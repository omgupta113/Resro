#!/usr/bin/env python3
"""
AMCL Initializer Node
Initializes AMCL with a waypoint pose from saved map data
"""

import rclpy
from rclpy.node import Node
from geometry_msgs.msg import PoseWithCovarianceStamped
from std_msgs.msg import String
import json
import os
import math
from ament_index_python.packages import get_package_share_directory


class AMCLInitializer(Node):
    def __init__(self):
        super().__init__('amcl_initializer')

        # Publisher for initial pose
        self.initial_pose_pub = self.create_publisher(
            PoseWithCovarianceStamped,
            '/initialpose',
            10
        )

        # Subscribe to initialization request with map name and waypoint ID
        self.init_request_sub = self.create_subscription(
            String,
            '/initialize_amcl_with_waypoint',
            self.initialize_callback,
            10
        )

        # Get package directory
        try:
            self.pkg_share = get_package_share_directory('diffdrive_description')
        except:
            self.pkg_share = os.path.expanduser('~/robit/robit_ws/src/differential_drive_amr')

        self.maps_dir = os.path.join(self.pkg_share, 'maps')

        self.get_logger().info('AMCL Initializer Node started')
        self.get_logger().info('Waiting for initialization requests on /initialize_amcl_with_waypoint')
        self.get_logger().info('Message format: {"map_name": "map1", "waypoint_id": "home"}')

    def initialize_callback(self, msg):
        """
        Receive initialization request with map name and waypoint ID
        Expected JSON format: {"map_name": "map1", "waypoint_id": "home"}
        """
        try:
            request_data = json.loads(msg.data)
            map_name = request_data.get('map_name')
            waypoint_id = request_data.get('waypoint_id')

            if not map_name or not waypoint_id:
                self.get_logger().error('Invalid request: missing map_name or waypoint_id')
                return

            self.get_logger().info(f'Initializing AMCL with map: {map_name}, waypoint: {waypoint_id}')

            # Load waypoint data
            waypoint = self.load_waypoint(map_name, waypoint_id)

            if waypoint:
                # Publish initial pose
                self.publish_initial_pose(waypoint)
                self.get_logger().info(f'✅ AMCL initialized with waypoint: {waypoint["name"]}')
            else:
                self.get_logger().error(f'❌ Failed to load waypoint: {waypoint_id} from map: {map_name}')

        except json.JSONDecodeError as e:
            self.get_logger().error(f'Failed to parse initialization request: {e}')
        except Exception as e:
            self.get_logger().error(f'Error during initialization: {e}')

    def load_waypoint(self, map_name, waypoint_id):
        """Load waypoint data from map's waypoints.json file"""
        try:
            # Find map in database
            database_file = os.path.join(self.maps_dir, 'map_database.json')

            if not os.path.exists(database_file):
                self.get_logger().error('Map database not found')
                return None

            with open(database_file, 'r') as f:
                database = json.load(f)

            # Find map entry
            map_entry = None
            for m in database.get('maps', []):
                if m['name'] == map_name:
                    map_entry = m
                    break

            if not map_entry:
                self.get_logger().error(f'Map {map_name} not found in database')
                return None

            # Load waypoints file
            map_dir = map_entry['path']
            waypoints_file = os.path.join(map_dir, 'waypoints.json')

            if not os.path.exists(waypoints_file):
                self.get_logger().error(f'Waypoints file not found: {waypoints_file}')
                return None

            with open(waypoints_file, 'r') as f:
                waypoints_data = json.load(f)

            # Find waypoint by ID
            for wp in waypoints_data.get('waypoints', []):
                if wp['id'] == waypoint_id:
                    return wp

            self.get_logger().error(f'Waypoint {waypoint_id} not found in map')
            return None

        except Exception as e:
            self.get_logger().error(f'Failed to load waypoint: {e}')
            return None

    def publish_initial_pose(self, waypoint):
        """Publish initial pose to /initialpose topic"""
        pose_msg = PoseWithCovarianceStamped()

        # Header
        pose_msg.header.stamp = self.get_clock().now().to_msg()
        pose_msg.header.frame_id = 'map'

        # Position
        pose_msg.pose.pose.position.x = float(waypoint['x'])
        pose_msg.pose.pose.position.y = float(waypoint['y'])
        pose_msg.pose.pose.position.z = float(waypoint.get('z', 0.0))

        # Orientation (convert yaw to quaternion)
        yaw = float(waypoint.get('yaw', 0.0))
        quat = self.yaw_to_quaternion(yaw)
        pose_msg.pose.pose.orientation.x = quat[0]
        pose_msg.pose.pose.orientation.y = quat[1]
        pose_msg.pose.pose.orientation.z = quat[2]
        pose_msg.pose.pose.orientation.w = quat[3]

        # Covariance (uncertainty in the initial pose)
        # Set small covariance to indicate high confidence
        # Format: [x, y, z, rotation about X, rotation about Y, rotation about Z]
        covariance = [0.0] * 36
        covariance[0] = 0.25  # x variance (0.5m std dev)
        covariance[7] = 0.25  # y variance (0.5m std dev)
        covariance[35] = 0.06853  # yaw variance (0.2617 rad = 15 degrees std dev)
        pose_msg.pose.covariance = covariance

        # Publish initial pose
        self.initial_pose_pub.publish(pose_msg)

        self.get_logger().info(f'Published initial pose: x={waypoint["x"]:.2f}, y={waypoint["y"]:.2f}, yaw={yaw:.2f}')

    def yaw_to_quaternion(self, yaw):
        """Convert yaw angle (radians) to quaternion [x, y, z, w]"""
        return [
            0.0,
            0.0,
            math.sin(yaw / 2.0),
            math.cos(yaw / 2.0)
        ]


def main(args=None):
    rclpy.init(args=args)
    node = AMCLInitializer()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
