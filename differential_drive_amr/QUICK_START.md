# 🤖 Robot Control Server - Quick Start Guide

## One-Command Launch

```bash
ros2 launch diffdrive_description robot_server.launch.py
```

That's it! This single command starts:
- ✅ ROSBridge WebSocket Server (port 9090)
- ✅ HTTP Web Dashboard Server (port 8080)
- ✅ Robot Control Manager (ROS2 services)
- ✅ Robot State Publisher

## Access the Dashboard

After launching, you'll see output like:

```
======================================================================
🤖  ROBOT CONTROL SERVER STARTED
======================================================================

📡 ROSBridge WebSocket Server:
   - Local:  ws://localhost:9090
   - Network: ws://192.168.1.100:9090

🌐 Web Dashboard:
   - Local:  http://localhost:8080
   - Network: http://192.168.1.100:8080

💡 To access from another device on your network:
   1. Open browser to: http://192.168.1.100:8080
   2. Update ROSBridge URL to: ws://192.168.1.100:9090
   3. Click 'Connect' button

======================================================================
```

### Local Access (on Raspberry Pi)
1. Open browser: `http://localhost:8080`
2. Click "Connect" (auto-connects to `ws://localhost:9090`)

### Remote Access (from laptop/phone on same WiFi)
1. Open browser: `http://<ROBOT_IP>:8080`
2. Update ROSBridge URL in dashboard to: `ws://<ROBOT_IP>:9090`
3. Click "Connect"

## Dashboard Features

### 🎮 Subsystem Controls
- **Hardware** - Start/stop motors, sensors, controllers
- **SLAM** - Start/stop mapping mode
- **Localization** - Start/stop AMCL localization
- **Navigation** - Start/stop Nav2 navigation stack

### 🗺️ Live Map Visualization
- Real-time occupancy grid display
- Robot position and orientation
- Laser scan overlay

### 📊 Status Monitoring
- Connection status indicator
- Live status log
- Subsystem health indicators

## Typical Workflows

### Mapping a New Area
1. Click "Start Hardware" ✅
2. Click "Start SLAM" ✅
3. Drive robot around using teleop
4. Save map when done

### Autonomous Navigation
1. Click "Start Hardware" ✅
2. Click "Start Localization" ✅ (requires existing map)
3. Click "Start Navigation" ✅
4. Send navigation goals via RViz or web interface

## Command Line Control (Alternative)

You can also control subsystems via ROS2 services:

```bash
# Start hardware
ros2 service call /start_hardware std_srvs/srv/Trigger

# Start SLAM
ros2 service call /start_slam std_srvs/srv/Trigger

# Start localization
ros2 service call /start_localization std_srvs/srv/Trigger

# Start navigation
ros2 service call /start_navigation std_srvs/srv/Trigger
```

## Firewall Setup (if needed)

If you can't connect from another device:

```bash
# Allow ports 8080 (web) and 9090 (rosbridge)
sudo ufw allow 8080
sudo ufw allow 9090

# Or disable firewall temporarily for testing
sudo ufw disable
```

## Custom Ports

```bash
ros2 launch diffdrive_description robot_server.launch.py \
    rosbridge_port:=9091 \
    web_server_port:=8081
```

## Troubleshooting

### Web page loads but won't connect
- Check ROSBridge URL matches robot IP
- Verify port 9090 is accessible: `netstat -an | grep 9090`
- Check firewall settings

### Can't access from another device
- Verify both devices on same network
- Ping robot from other device: `ping <ROBOT_IP>`
- Check firewall allows ports 8080 and 9090

### Services don't work
- Verify robot_control_manager is running: `ros2 node list`
- Check service list: `ros2 service list | grep start`

## More Information

See `README_SERVER_SETUP.md` for detailed documentation including:
- Auto-start on boot setup
- Security considerations
- Performance notes
- Advanced configuration
