#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist, TwistStamped

class VelocityForwarder(Node):
    def __init__(self):
        super().__init__('velocity_forwarder1')
        
        # Subscriber for /cmd_vel (Twist)
        self.subscription = self.create_subscription(
            Twist,
            '/cmd_vel',
            self.cmd_vel_callback,
            10)
        self.subscription  # prevent unused variable warning
        
        # Publisher for /diff_cont/cmd_vel (TwistStamped)
        self.publisher = self.create_publisher(
            TwistStamped,
            '/diff_cont/cmd_vel',
            10)
        
        self.get_logger().info("VelocityForwarder node started, waiting for /cmd_vel messages...")
    
    def cmd_vel_callback(self, msg: Twist):
        # Log receipt of the message
        self.get_logger().info(
            f"Received /cmd_vel - linear.x: {msg.linear.x:.3f}, angular.z: {msg.angular.z:.3f}")
        
        # Create TwistStamped message
        twist_stamped = TwistStamped()
        
        # Set the header with current timestamp
        twist_stamped.header.stamp = self.get_clock().now().to_msg()
        twist_stamped.header.frame_id = 'base_link'  # Change frame_id if needed
        
        # Copy the twist data
        twist_stamped.twist = msg
        
        # Publish the TwistStamped message
        self.publisher.publish(twist_stamped)
        
        self.get_logger().info("Published TwistStamped to /diff_cont/cmd_vel")

def main(args=None):
    rclpy.init(args=args)
    node = VelocityForwarder()
    
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()