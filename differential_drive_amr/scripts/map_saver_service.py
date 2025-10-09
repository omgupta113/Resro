#!/usr/bin/env python3
"""
Map Saver Service Node
Provides ROS2 services to save maps and manage waypoints
"""

import rclpy
from rclpy.node import Node
from std_srvs.srv import Trigger
from std_msgs.msg import String
from nav_msgs.msg import OccupancyGrid
import json
import os
import yaml
import numpy as np
from PIL import Image
from datetime import datetime
from ament_index_python.packages import get_package_share_directory
import re

class MapSaverService(Node):
    def __init__(self):
        super().__init__('map_saver_service')

        # Get package directory
        try:
            self.pkg_share = get_package_share_directory('diffdrive_description')
        except:
            # Fallback to source directory during development
            self.pkg_share = os.path.expanduser('~/robit/robit_ws/src/differential_drive_amr')

        self.maps_dir = os.path.join(self.pkg_share, 'maps')

        # Create maps directory if it doesn't exist
        os.makedirs(self.maps_dir, exist_ok=True)

        # Store current map
        self.current_map = None
        self.map_name = None
        self.custom_map_name = None

        # Subscribe to map topic
        self.map_subscriber = self.create_subscription(
            OccupancyGrid,
            '/map',
            self.map_callback,
            10
        )

        # Subscribe to custom map name and waypoints topic
        self.name_subscriber = self.create_subscription(
            String,
            '/set_map_name',
            self.set_map_name_callback,
            10
        )

        # Store waypoints data (JSON string)
        self.waypoints_json = None
        self.waypoints_subscriber = self.create_subscription(
            String,
            '/set_waypoints_data',
            self.set_waypoints_callback,
            10
        )

        # Create service (will use custom name if set, otherwise auto-generate)
        self.save_map_service = self.create_service(
            Trigger,
            'save_current_map',
            self.save_map_callback
        )

        # Create service to list available maps
        self.list_maps_service = self.create_service(
            Trigger,
            'list_available_maps',
            self.list_maps_callback
        )

        # Publisher to send maps list
        self.maps_list_publisher = self.create_publisher(
            String,
            'available_maps_list',
            10
        )

        # Publisher to send waypoints list
        self.waypoints_publisher = self.create_publisher(
            String,
            'map_waypoints',
            10
        )

        # Subscribe to request for specific map's waypoints
        # Use compatible QoS with rosbridge (TRANSIENT_LOCAL)
        from rclpy.qos import QoSProfile, DurabilityPolicy
        waypoints_qos = QoSProfile(depth=10, durability=DurabilityPolicy.TRANSIENT_LOCAL)

        self.request_waypoints_sub = self.create_subscription(
            String,
            'request_map_waypoints',
            self.request_waypoints_callback,
            waypoints_qos
        )

        # Publisher for status updates
        self.get_logger().info('Map Saver Service initialized')
        self.get_logger().info(f'Maps directory: {self.maps_dir}')
        self.get_logger().info('Services: /save_current_map, /list_available_maps')
        self.get_logger().info('Topics: /available_maps_list, /map_waypoints, /request_map_waypoints')

    def map_callback(self, msg):
        """Store the latest map"""
        self.current_map = msg

    def set_map_name_callback(self, msg):
        """Set custom map name from topic"""
        name = msg.data.strip()
        if name:
            # Sanitize name: only alphanumeric, underscores, hyphens
            name = re.sub(r'[^a-zA-Z0-9_\-]', '_', name)
            self.custom_map_name = name
            self.get_logger().info(f'Custom map name set to: {name}')
        else:
            self.custom_map_name = None
            self.get_logger().info('Custom map name cleared, will use timestamp')

    def set_waypoints_callback(self, msg):
        """Store waypoints data as JSON string"""
        try:
            # Validate JSON
            waypoints_data = json.loads(msg.data)
            self.waypoints_json = msg.data
            self.get_logger().info(f'Waypoints data received: {len(waypoints_data)} waypoints')
        except json.JSONDecodeError as e:
            self.get_logger().error(f'Invalid waypoints JSON: {e}')
            self.waypoints_json = None

    def save_map_callback(self, request, response):
        """Service callback to save current map"""
        if self.current_map is None:
            response.success = False
            response.message = "No map data available. Start SLAM or localization first."
            self.get_logger().error(response.message)
            return response

        try:
            # Use custom name if set, otherwise generate timestamp name
            if self.custom_map_name:
                self.map_name = self.custom_map_name
                self.custom_map_name = None  # Clear after use
            else:
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                self.map_name = f"map_{timestamp}"

            # Create directory for this map
            map_dir = os.path.join(self.maps_dir, self.map_name)

            # Check if directory exists
            if os.path.exists(map_dir):
                response.success = False
                response.message = f"Map '{self.map_name}' already exists. Please use a different name."
                self.get_logger().error(response.message)
                return response

            os.makedirs(map_dir, exist_ok=True)

            # Save map image (.pgm)
            pgm_file = os.path.join(map_dir, f"{self.map_name}.pgm")
            self.save_map_image(self.current_map, pgm_file)

            # Save map metadata (.yaml)
            yaml_file = os.path.join(map_dir, f"{self.map_name}.yaml")
            self.save_map_yaml(self.current_map, yaml_file, pgm_file)

            # Create empty waypoints file
            waypoints_file = os.path.join(map_dir, "waypoints.json")
            self.create_waypoints_file(waypoints_file)

            # Update map database
            self.update_map_database(self.map_name, map_dir)

            response.success = True
            response.message = f"Map saved successfully as '{self.map_name}' in {map_dir}"
            self.get_logger().info(response.message)

        except Exception as e:
            response.success = False
            response.message = f"Failed to save map: {str(e)}"
            self.get_logger().error(response.message)

        return response

    def save_map_image(self, map_msg, filename):
        """Save occupancy grid as PGM image"""
        width = map_msg.info.width
        height = map_msg.info.height

        # Convert occupancy grid to image array
        # -1 = unknown (205), 0 = free (254), 100 = occupied (0)
        img_array = np.zeros((height, width), dtype=np.uint8)

        for y in range(height):
            for x in range(width):
                idx = y * width + x
                value = map_msg.data[idx]

                if value == -1:
                    # Unknown - gray
                    img_array[height - 1 - y, x] = 205
                elif value == 0:
                    # Free - white
                    img_array[height - 1 - y, x] = 254
                else:
                    # Occupied - black
                    img_array[height - 1 - y, x] = 0

        # Save as PGM
        img = Image.fromarray(img_array, mode='L')
        img.save(filename)
        self.get_logger().info(f"Saved map image: {filename}")

    def save_map_yaml(self, map_msg, yaml_filename, pgm_filename):
        """Save map metadata as YAML"""
        map_yaml = {
            'image': os.path.basename(pgm_filename),
            'resolution': float(map_msg.info.resolution),
            'origin': [
                float(map_msg.info.origin.position.x),
                float(map_msg.info.origin.position.y),
                float(map_msg.info.origin.position.z)
            ],
            'negate': 0,
            'occupied_thresh': 0.65,
            'free_thresh': 0.196,
            'mode': 'trinary'
        }

        with open(yaml_filename, 'w') as f:
            yaml.dump(map_yaml, f, default_flow_style=False)

        self.get_logger().info(f"Saved map YAML: {yaml_filename}")

    def create_waypoints_file(self, filename):
        """Create waypoints JSON file with user waypoints if available"""
        # Parse waypoints from frontend if available
        waypoints_list = []

        if self.waypoints_json:
            try:
                # Parse the JSON string from frontend
                waypoints_list = json.loads(self.waypoints_json)
                self.get_logger().info(f"Using {len(waypoints_list)} waypoints from frontend")
            except json.JSONDecodeError as e:
                self.get_logger().error(f"Failed to parse waypoints JSON: {e}")
                waypoints_list = []

        # If no waypoints from frontend, add default home waypoint
        if len(waypoints_list) == 0:
            waypoints_list = [
                {
                    "id": "home",
                    "name": "Home",
                    "x": 0.0,
                    "y": 0.0,
                    "z": 0.0,
                    "yaw": 0.0,
                    "description": "Default home position",
                    "type": "default",
                    "created_date": datetime.now().isoformat()
                }
            ]
            self.get_logger().info("No waypoints received, using default home waypoint")

        waypoints_data = {
            "map_name": self.map_name,
            "created_date": datetime.now().isoformat(),
            "last_modified": datetime.now().isoformat(),
            "waypoints": waypoints_list
        }

        with open(filename, 'w') as f:
            json.dump(waypoints_data, f, indent=2)

        self.get_logger().info(f"Created waypoints file: {filename} with {len(waypoints_list)} waypoints")

        # Clear waypoints data after saving
        self.waypoints_json = None

    def update_map_database(self, map_name, map_dir):
        """Update the master map database"""
        database_file = os.path.join(self.maps_dir, 'map_database.json')

        # Load existing database or create new
        if os.path.exists(database_file):
            with open(database_file, 'r') as f:
                database = json.load(f)
        else:
            database = {"maps": []}

        # Add new map entry
        map_entry = {
            "name": map_name,
            "path": map_dir,
            "created_date": datetime.now().isoformat(),
            "yaml_file": f"{map_name}.yaml",
            "pgm_file": f"{map_name}.pgm",
            "waypoints_file": "waypoints.json"
        }

        database["maps"].append(map_entry)

        # Save updated database
        with open(database_file, 'w') as f:
            json.dump(database, f, indent=2)

        self.get_logger().info(f"Updated map database: {database_file}")

    def list_maps_callback(self, request, response):
        """Service callback to list all available maps"""
        try:
            database_file = os.path.join(self.maps_dir, 'map_database.json')

            if not os.path.exists(database_file):
                response.success = False
                response.message = "No maps database found. Save a map first."
                return response

            with open(database_file, 'r') as f:
                database = json.load(f)

            maps_count = len(database.get("maps", []))

            # Publish the maps list to topic
            maps_msg = String()
            maps_msg.data = json.dumps(database)
            self.maps_list_publisher.publish(maps_msg)

            response.success = True
            response.message = f"Found {maps_count} maps. Published to /available_maps_list"
            self.get_logger().info(f"Listed {maps_count} available maps")

        except Exception as e:
            response.success = False
            response.message = f"Failed to list maps: {str(e)}"
            self.get_logger().error(response.message)

        return response

    def request_waypoints_callback(self, msg):
        """Callback when frontend requests waypoints for a specific map"""
        map_name = msg.data.strip()
        self.get_logger().info(f"🔔 Received waypoint request for map: '{map_name}'")

        try:
            # Find map in database
            database_file = os.path.join(self.maps_dir, 'map_database.json')

            if not os.path.exists(database_file):
                self.get_logger().error(f"Map database not found")
                return

            with open(database_file, 'r') as f:
                database = json.load(f)

            map_entry = None
            for m in database.get("maps", []):
                if m["name"] == map_name:
                    map_entry = m
                    break

            if not map_entry:
                self.get_logger().error(f"Map '{map_name}' not found in database")
                return

            # Load waypoints from the map's waypoints.json
            map_dir = map_entry["path"]
            waypoints_file = os.path.join(map_dir, "waypoints.json")

            if not os.path.exists(waypoints_file):
                self.get_logger().warn(f"Waypoints file not found for map '{map_name}'")
                waypoints_data = {
                    "map_name": map_name,
                    "waypoints": []
                }
            else:
                with open(waypoints_file, 'r') as f:
                    waypoints_data = json.load(f)

            # Publish waypoints
            waypoints_msg = String()
            waypoints_msg.data = json.dumps(waypoints_data)
            self.waypoints_publisher.publish(waypoints_msg)

            waypoint_count = len(waypoints_data.get("waypoints", []))
            self.get_logger().info(f"Published {waypoint_count} waypoints for map '{map_name}'")

        except Exception as e:
            self.get_logger().error(f"Failed to load waypoints for map '{map_name}': {str(e)}")

def main(args=None):
    rclpy.init(args=args)
    node = MapSaverService()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
