from launch import LaunchDescription
from launch.actions import ExecuteProcess, DeclareLaunchArgument, IncludeLaunchDescription
from launch.substitutions import Command, LaunchConfiguration, PathJoinSubstitution
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare
import os

def generate_launch_description():
    package_name = 'diffdrive_description'
    pkg_share    = FindPackageShare(package_name).find(package_name)

    aurora_ip = LaunchConfiguration('aurora_ip')

    urdf_path = os.path.join(pkg_share, 'urdf', 'my_robot.urdf.xacro')
    robot_description_content = Command(['xacro ', urdf_path])
    robot_description = {'robot_description': robot_description_content, 'use_sim_time': False}

    robot_state_pub_node = Node(
        package='robot_state_publisher',
        executable='robot_state_publisher',
        output='screen',
        parameters=[robot_description]
    )

    joint_state_pub_node = Node(
        package='joint_state_publisher',
        executable='joint_state_publisher',
        name='joint_state_publisher',
        parameters=[{'use_sim_time': False}]
    )

    stm32_drive_script = os.path.join(pkg_share, 'scripts', 'stm32_drive_node.py')
    stm32_drive_node = ExecuteProcess(
        cmd=['python3', stm32_drive_script],
        name='stm32_drive',
        output='screen'
    )

    # Aurora S — publishes odom → base_footprint TF and odometry.
    # robot_frame = base_footprint avoids TF conflict with robot_state_publisher.
    # scan_pub_period = 0.0 disables Aurora internal LiDAR (we use external YDLidar).
    aurora_node = Node(
        package='slamware_ros_sdk',
        executable='slamware_ros_sdk_server_node',
        name='slamware_ros_sdk_server_node',
        output='screen',
        parameters=[{
            'ip_address': aurora_ip,
            'robot_frame': 'base_footprint',
            'scan_pub_period': 0.0,
        }],
    )

    # Static TF for YDLidar mount: base_link → laser_frame
    # z=0.10m, yaw=π (LiDAR mounted upside-down/reversed)
    laser_tf = Node(
        package='tf2_ros',
        executable='static_transform_publisher',
        name='laser_frame_publisher',
        arguments=['--x', '0', '--y', '0', '--z', '0.10',
                   '--yaw', '3.14159', '--pitch', '0', '--roll', '0',
                   '--frame-id', 'base_link',
                   '--child-frame-id', 'laser_frame'],
    )

    ydlidar_node = IncludeLaunchDescription(
        PythonLaunchDescriptionSource([
            PathJoinSubstitution([
                FindPackageShare('ydlidar_ros2_driver'),
                'launch',
                'ydlidar_launch.py',
            ])
        ])
    )

    return LaunchDescription([
        DeclareLaunchArgument(
            'aurora_ip',
            default_value='192.168.11.1',
            description='IP address of the Aurora S',
        ),
        robot_state_pub_node,
        joint_state_pub_node,
        stm32_drive_node,
        aurora_node,
        laser_tf,
        ydlidar_node,
    ])
