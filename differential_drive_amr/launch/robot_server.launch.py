#!/usr/bin/env python3
"""
Master Launch File for Robot Control Server
Manages all robot subsystems with rosbridge web interface
"""

from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, ExecuteProcess
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from ament_index_python.packages import get_package_share_directory
import os

def generate_launch_description():
    # Get package directories
    pkg_share = get_package_share_directory('diffdrive_description')

    # Declare launch arguments
    use_sim_time = LaunchConfiguration('use_sim_time', default='false')
    rosbridge_port = LaunchConfiguration('rosbridge_port', default='9090')

    # Get URDF for robot state publisher
    from launch.substitutions import Command
    urdf_path = os.path.join(pkg_share, 'urdf', 'my_robot.urdf.xacro')
    robot_description_content = Command(['xacro ', urdf_path])

    # 1. Rosbridge Server for web interface
    rosbridge_node = Node(
        package='rosbridge_server',
        executable='rosbridge_websocket',
        name='rosbridge_server',
        parameters=[{
            'port': rosbridge_port,
            'address': '0.0.0.0',  # Allow external connections
            'retry_startup_delay': 5.0,
            'fragment_timeout': 600,
            'delay_between_messages': 0.0,
            'max_message_size': 10000000,
        }],
        output='screen'
    )

    # 2. Robot State Publisher (for visualization)
    robot_state_publisher = Node(
        package='robot_state_publisher',
        executable='robot_state_publisher',
        name='robot_state_publisher_server',
        parameters=[{
            'robot_description': robot_description_content,
            'use_sim_time': use_sim_time,
            'publish_frequency': 30.0
        }],
        output='screen'
    )

    # 3. Robot Control Manager Node (Python service node)
    # This node will handle starting/stopping different subsystems
    robot_manager_node = Node(
        package='diffdrive_description',
        executable='robot_control_manager.py',
        name='robot_control_manager',
        output='screen',
        parameters=[{
            'use_sim_time': use_sim_time,
            'pkg_share': pkg_share
        }]
    )

    # 3b. Map Saver Service Node
    # Provides service to save maps and manage waypoints
    map_saver_node = Node(
        package='diffdrive_description',
        executable='map_saver_service.py',
        name='map_saver_service',
        output='screen',
        parameters=[{
            'use_sim_time': use_sim_time
        }]
    )

    # 3c. AMCL Initializer Node
    # Initializes AMCL with waypoint poses
    amcl_initializer_node = Node(
        package='diffdrive_description',
        executable='amcl_initializer.py',
        name='amcl_initializer',
        output='screen',
        parameters=[{
            'use_sim_time': use_sim_time
        }]
    )

    # 4. HTTP Server for Web Interface
    # Serves the web dashboard on local network
    web_interface_path = os.path.join(pkg_share, 'web_interface')
    web_server = ExecuteProcess(
        cmd=['python3', '-m', 'http.server', '8080', '--bind', '0.0.0.0', '--directory', web_interface_path],
        name='web_interface_server',
        output='screen',
        shell=False
    )

    # 5. Display access information
    access_info_script = os.path.join(pkg_share, 'scripts', 'print_access_info.py')
    print_access_info = ExecuteProcess(
        cmd=['python3', access_info_script, '9090', '8080'],
        name='print_access_info',
        output='screen',
        shell=False
    )

    return LaunchDescription([
        # Declare arguments
        DeclareLaunchArgument(
            'use_sim_time',
            default_value='false',
            description='Use simulation time'
        ),
        DeclareLaunchArgument(
            'rosbridge_port',
            default_value='9090',
            description='Port for rosbridge websocket server'
        ),

        # Launch nodes
        rosbridge_node,
        robot_state_publisher,
        robot_manager_node,
        map_saver_node,
        amcl_initializer_node,
        web_server,
        print_access_info,
    ])
