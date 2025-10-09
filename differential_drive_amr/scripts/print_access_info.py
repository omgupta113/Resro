#!/usr/bin/env python3
"""
Prints network access information for the robot web interface
"""
import socket
import sys

def get_ip_address():
    """Get the primary IP address of the host"""
    try:
        # Create a socket to determine the primary network interface IP
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "Unable to determine IP"

def main():
    ip_addr = get_ip_address()
    rosbridge_port = sys.argv[1] if len(sys.argv) > 1 else "9090"
    web_port = sys.argv[2] if len(sys.argv) > 2 else "8080"

    print("\n" + "="*70)
    print("🤖  ROBOT CONTROL SERVER STARTED")
    print("="*70)
    print(f"\n📡 ROSBridge WebSocket Server:")
    print(f"   - Local:  ws://localhost:{rosbridge_port}")
    print(f"   - Network: ws://{ip_addr}:{rosbridge_port}")
    print(f"\n🌐 Web Dashboard:")
    print(f"   - Local:  http://localhost:{web_port}")
    print(f"   - Network: http://{ip_addr}:{web_port}")
    print(f"\n💡 To access from another device on your network:")
    print(f"   1. Open browser to: http://{ip_addr}:{web_port}")
    print(f"   2. Update ROSBridge URL to: ws://{ip_addr}:{rosbridge_port}")
    print(f"   3. Click 'Connect' button")
    print("\n" + "="*70 + "\n")

if __name__ == '__main__':
    main()
