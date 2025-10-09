#!/usr/bin/env python3
"""
Robot Control Manager Node
Manages launching and stopping different robot subsystems via ROS2 services
"""

import rclpy
from rclpy.node import Node
from std_srvs.srv import Trigger
from std_msgs.msg import String
import subprocess
import signal
import os
from ament_index_python.packages import get_package_share_directory

class RobotControlManager(Node):
    def __init__(self):
        super().__init__('robot_control_manager')

        # Store process handles
        self.processes = {
            'hardware': None,
            'slam': None,
            'localization': None,
            'navigation': None
        }

        # Get package share directory
        self.pkg_share = get_package_share_directory('diffdrive_description')

        # Store selected map for localization
        self.selected_map_path = None

        # Subscribe to map selection topic
        self.create_subscription(
            String,
            'selected_map_for_localization',
            self.selected_map_callback,
            10
        )

        # Create services for each subsystem
        self.create_service(Trigger, 'start_hardware', self.start_hardware_callback)
        self.create_service(Trigger, 'stop_hardware', self.stop_hardware_callback)

        self.create_service(Trigger, 'start_slam', self.start_slam_callback)
        self.create_service(Trigger, 'stop_slam', self.stop_slam_callback)

        self.create_service(Trigger, 'start_localization', self.start_localization_callback)
        self.create_service(Trigger, 'stop_localization', self.stop_localization_callback)

        self.create_service(Trigger, 'start_navigation', self.start_navigation_callback)
        self.create_service(Trigger, 'stop_navigation', self.stop_navigation_callback)

        # Status publisher
        self.status_pub = self.create_publisher(String, 'robot_status', 10)
        self.timer = self.create_timer(1.0, self.publish_status)

        self.get_logger().info('Robot Control Manager initialized')
        self.get_logger().info('Available services:')
        self.get_logger().info('  - /start_hardware, /stop_hardware')
        self.get_logger().info('  - /start_slam, /stop_slam')
        self.get_logger().info('  - /start_localization, /stop_localization')
        self.get_logger().info('  - /start_navigation, /stop_navigation')

    def selected_map_callback(self, msg):
        """Store the selected map path for localization"""
        self.selected_map_path = msg.data
        self.get_logger().info(f"Map selected for localization: {self.selected_map_path}")

    def start_process(self, name, launch_file):
        """Start a launch file as subprocess"""
        if self.processes[name] is not None and self.processes[name].poll() is None:
            return False, f"{name} is already running"

        try:
            cmd = ['ros2', 'launch', 'diffdrive_description', launch_file]
            self.processes[name] = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                preexec_fn=os.setsid  # Create new process group
            )
            self.get_logger().info(f"Started {name} (PID: {self.processes[name].pid})")
            return True, f"{name} started successfully"
        except Exception as e:
            self.get_logger().error(f"Failed to start {name}: {str(e)}")
            return False, f"Failed to start {name}: {str(e)}"

    def start_process_with_args(self, name, launch_file, args_dict):
        """Start a launch file with arguments as subprocess"""
        if self.processes[name] is not None and self.processes[name].poll() is None:
            return False, f"{name} is already running"

        try:
            cmd = ['ros2', 'launch', 'diffdrive_description', launch_file]

            # Add launch arguments
            for key, value in args_dict.items():
                cmd.append(f'{key}:={value}')

            self.get_logger().info(f"Starting {name} with command: {' '.join(cmd)}")

            self.processes[name] = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                preexec_fn=os.setsid  # Create new process group
            )
            self.get_logger().info(f"Started {name} (PID: {self.processes[name].pid})")
            return True, f"{name} started successfully with map: {args_dict.get('map', 'default')}"
        except Exception as e:
            self.get_logger().error(f"Failed to start {name}: {str(e)}")
            return False, f"Failed to start {name}: {str(e)}"

    def stop_process(self, name):
        """Stop a running process"""
        if self.processes[name] is None or self.processes[name].poll() is not None:
            return False, f"{name} is not running"

        try:
            # Send SIGTERM to process group
            os.killpg(os.getpgid(self.processes[name].pid), signal.SIGTERM)
            self.processes[name].wait(timeout=5)
            self.processes[name] = None
            self.get_logger().info(f"Stopped {name}")
            return True, f"{name} stopped successfully"
        except subprocess.TimeoutExpired:
            # Force kill if not responding
            os.killpg(os.getpgid(self.processes[name].pid), signal.SIGKILL)
            self.processes[name] = None
            return True, f"{name} force stopped"
        except Exception as e:
            self.get_logger().error(f"Failed to stop {name}: {str(e)}")
            return False, f"Failed to stop {name}: {str(e)}"

    # Hardware callbacks
    def start_hardware_callback(self, request, response):
        response.success, response.message = self.start_process('hardware', 'real_robot.launch.py')
        return response

    def stop_hardware_callback(self, request, response):
        response.success, response.message = self.stop_process('hardware')
        return response

    # SLAM callbacks
    def start_slam_callback(self, request, response):
        # Note: User needs to manually specify slam_toolbox launch command
        # For now, we'll provide a placeholder
        if self.processes['slam'] is not None and self.processes['slam'].poll() is None:
            response.success = False
            response.message = "SLAM is already running"
        else:
            try:
                # Adjust this command based on your slam_toolbox installation
                cmd = ['ros2', 'launch', 'slam_toolbox', 'online_async_launch.py']
                self.processes['slam'] = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    preexec_fn=os.setsid
                )
                response.success = True
                response.message = f"SLAM started (PID: {self.processes['slam'].pid})"
                self.get_logger().info(response.message)
            except Exception as e:
                response.success = False
                response.message = f"Failed to start SLAM: {str(e)}"
                self.get_logger().error(response.message)
        return response

    def stop_slam_callback(self, request, response):
        response.success, response.message = self.stop_process('slam')
        return response

    # Localization callbacks
    def start_localization_callback(self, request, response):
        # Check if map was selected
        if self.selected_map_path is None:
            response.success = False
            response.message = "No map selected. Please select a map first."
            self.get_logger().error(response.message)
            return response

        # Start localization with selected map
        response.success, response.message = self.start_process_with_args(
            'localization',
            'localization_nav.launch.py',
            {'map': self.selected_map_path}
        )
        return response

    def stop_localization_callback(self, request, response):
        response.success, response.message = self.stop_process('localization')
        return response

    # Navigation callbacks
    def start_navigation_callback(self, request, response):
        response.success, response.message = self.start_process('navigation', 'navigation.launch.py')
        return response

    def stop_navigation_callback(self, request, response):
        response.success, response.message = self.stop_process('navigation')
        return response

    def publish_status(self):
        """Publish current status of all subsystems"""
        status = {
            'hardware': self.processes['hardware'] is not None and self.processes['hardware'].poll() is None,
            'slam': self.processes['slam'] is not None and self.processes['slam'].poll() is None,
            'localization': self.processes['localization'] is not None and self.processes['localization'].poll() is None,
            'navigation': self.processes['navigation'] is not None and self.processes['navigation'].poll() is None
        }
        msg = String()
        msg.data = str(status)
        self.status_pub.publish(msg)

    def cleanup(self):
        """Cleanup all processes on shutdown"""
        self.get_logger().info('Shutting down all processes...')
        for name in self.processes:
            if self.processes[name] is not None and self.processes[name].poll() is None:
                try:
                    os.killpg(os.getpgid(self.processes[name].pid), signal.SIGTERM)
                    self.processes[name].wait(timeout=5)
                except:
                    pass

def main(args=None):
    rclpy.init(args=args)
    node = RobotControlManager()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.cleanup()
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
