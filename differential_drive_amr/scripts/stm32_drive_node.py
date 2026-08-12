#!/usr/bin/env python3
import sys
import math
import time
import os

sys.path.insert(0, os.path.expanduser('~/robot_vslam'))
from robot_comm import RobotComm, OdomData

import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist
from nav_msgs.msg import Odometry
from sensor_msgs.msg import JointState

WHEEL_BASE   = 0.34     # meters — matches wheel_separation in my_controllers.yaml
WHEEL_RADIUS = 0.055    # meters — matches wheel_radius in my_controllers.yaml
SERIAL_PORT  = '/dev/serial0'
SERIAL_BAUD  = 921600
SEND_RATE    = 20.0     # Hz — STM32 safety watchdog is 200 ms
WATCHDOG_TIMEOUT = 0.5  # seconds without /cmd_vel before forcing zero


class STM32DriveNode(Node):
    def __init__(self):
        super().__init__('stm32_drive')

        self.declare_parameter('serial_port',  SERIAL_PORT)
        self.declare_parameter('serial_baud',  SERIAL_BAUD)
        self.declare_parameter('wheel_base',   WHEEL_BASE)
        self.declare_parameter('wheel_radius', WHEEL_RADIUS)

        port             = self.get_parameter('serial_port').value
        baud             = self.get_parameter('serial_baud').value
        self.wheel_base  = self.get_parameter('wheel_base').value
        self.wheel_radius = self.get_parameter('wheel_radius').value

        # cmd_vel state
        self.target_v_left  = 0.0
        self.target_v_right = 0.0
        self.last_cmd_time  = self.get_clock().now()

        # wheel position accumulators (radians) for /joint_states
        self.pos_left       = 0.0
        self.pos_right      = 0.0
        self.last_odom_time = None

        # Publishers — same topics as the old diff_drive_controller + joint_state_broadcaster
        self.odom_pub  = self.create_publisher(Odometry,    '/diff_cont/odom', 10)
        self.joint_pub = self.create_publisher(JointState,  '/joint_states',   10)

        # Subscriber — same topic the old velocity_forwarder fed into the controller
        self.create_subscription(Twist, '/cmd_vel', self._on_cmd_vel, 10)

        # Timer keeps STM32 safety watchdog fed at 20 Hz
        self.create_timer(1.0 / SEND_RATE, self._send_tick)

        # Connect to STM32 — done last so the RX thread never fires before
        # publishers and state variables are fully initialised
        self.get_logger().info(f'Connecting to STM32 on {port} @ {baud} baud...')
        try:
            self.robot = RobotComm(port, baud)
        except Exception as e:
            self.get_logger().fatal(f'RobotComm init failed: {e}')
            sys.exit(1)

        self.robot.on_odom = self._on_odom
        self.get_logger().info('STM32 drive node ready — listening on /cmd_vel')

    # ------------------------------------------------------------------
    def _on_cmd_vel(self, msg: Twist):
        v = msg.linear.x
        w = msg.angular.z
        self.target_v_left  = v - (w * self.wheel_base / 2.0)
        self.target_v_right = v + (w * self.wheel_base / 2.0)
        self.last_cmd_time  = self.get_clock().now()

    # ------------------------------------------------------------------
    def _send_tick(self):
        elapsed = (self.get_clock().now() - self.last_cmd_time).nanoseconds * 1e-9
        if elapsed > WATCHDOG_TIMEOUT:
            self.target_v_left  = 0.0
            self.target_v_right = 0.0
        self.robot.set_velocity(self.target_v_left, self.target_v_right)

    # ------------------------------------------------------------------
    def _on_odom(self, odom: OdomData):
        now = self.get_clock().now()

        # Integrate wheel positions for joint states
        if self.last_odom_time is not None:
            dt = (now - self.last_odom_time).nanoseconds * 1e-9
            self.pos_left  += (odom.vel_left_mps  / self.wheel_radius) * dt
            self.pos_right += (odom.vel_right_mps / self.wheel_radius) * dt
        self.last_odom_time = now

        self._publish_odom(odom, now)
        self._publish_joint_states(odom, now)

    # ------------------------------------------------------------------
    def _publish_odom(self, odom: OdomData, now):
        msg = Odometry()
        msg.header.stamp    = now.to_msg()
        msg.header.frame_id = 'odom'
        msg.child_frame_id  = 'base_footprint'

        msg.pose.pose.position.x = odom.x_m
        msg.pose.pose.position.y = odom.y_m

        # Quaternion from yaw (theta)
        half = odom.theta_rad * 0.5
        msg.pose.pose.orientation.z = math.sin(half)
        msg.pose.pose.orientation.w = math.cos(half)

        # Twist in base frame
        msg.twist.twist.linear.x  = (odom.vel_left_mps + odom.vel_right_mps) / 2.0
        msg.twist.twist.angular.z = (odom.vel_right_mps - odom.vel_left_mps) / self.wheel_base

        # Covariances matching my_controllers.yaml
        for i, v in enumerate([0, 7, 14, 21, 28, 35]):
            msg.pose.covariance[v]  = 0.001
            msg.twist.covariance[v] = 0.01

        self.odom_pub.publish(msg)

    # ------------------------------------------------------------------
    def _publish_joint_states(self, odom: OdomData, now):
        msg = JointState()
        msg.header.stamp = now.to_msg()
        msg.name     = ['left_wheel_joint', 'right_wheel_joint']
        msg.position = [self.pos_left,  self.pos_right]
        msg.velocity = [odom.vel_left_mps  / self.wheel_radius,
                        odom.vel_right_mps / self.wheel_radius]
        msg.effort   = [0.0, 0.0]
        self.joint_pub.publish(msg)

    # ------------------------------------------------------------------
    def shutdown(self):
        self.get_logger().info('Shutdown — stopping motors')
        try:
            for _ in range(5):
                self.robot.set_velocity(0.0, 0.0)
                time.sleep(0.02)
            self.robot.close()
        except Exception:
            pass


def main():
    rclpy.init()
    node = STM32DriveNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.shutdown()
        node.destroy_node()
        try:
            rclpy.shutdown()
        except Exception:
            pass


if __name__ == '__main__':
    main()
