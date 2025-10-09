# 🤖 Differential Drive AMR Package

Complete ROS2 Humble package for a differential drive Autonomous Mobile Robot (AMR) with web-based control interface, SLAM, localization, navigation, and waypoint management.

---

## 📋 Table of Contents

- [Features](#-features)
- [Quick Start](#-quick-start)
- [Installation](#-installation)
- [Usage](#-usage)
- [Web Interface](#-web-interface)
- [Map & Waypoint Management](#-map--waypoint-management)
- [Architecture](#-architecture)
- [Troubleshooting](#-troubleshooting)
- [Documentation](#-documentation)

---

## ✨ Features

### Core Capabilities
- ✅ **Differential drive control** with ROS2 Control
- ✅ **SLAM mapping** (slam_toolbox)
- ✅ **AMCL localization** with map selection
- ✅ **Nav2 navigation** stack
- ✅ **Sensor fusion** (EKF) - IMU + wheel odometry
- ✅ **YDLidar** support for laser scanning

### Web Interface
- ✅ **Remote control dashboard** (no SSH required)
- ✅ **Real-time map visualization** with robot pose
- ✅ **Subsystem management** (Hardware, SLAM, Localization, Navigation)
- ✅ **Map saving** from web interface
- ✅ **Waypoint creation** by clicking on map
- ✅ **Map selection** for localization
- ✅ **Waypoint loading** and navigation

### Robot Specifications
- **Base:** 0.45m × 0.45m × 0.05m
- **Wheels:** 0.055m radius, 0.32m separation
- **Sensors:** YDLidar, IMU (BNO085/MPU6050)
- **Control Rate:** 30Hz (controllers), 50Hz (diff drive)

---

## 🚀 Quick Start

### 1. Launch Robot Server
```bash
cd ~/robit/robit_ws
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py
```

This starts:
- ROSBridge WebSocket Server (port 9090)
- HTTP Web Dashboard Server (port 8080)
- Robot Control Manager
- Map Saver Service
- Robot State Publisher

### 2. Access Web Interface
Open browser to: `http://<ROBOT_IP>:8080`

You'll see connection info in terminal:
```
======================================================================
🤖  ROBOT CONTROL SERVER STARTED
======================================================================

📡 ROSBridge WebSocket: ws://192.168.1.100:9090
🌐 Web Dashboard: http://192.168.1.100:8080
======================================================================
```

### 3. Basic Workflow

**For Mapping:**
1. Click "Start Hardware"
2. Click "Start SLAM"
3. Drive robot around (teleop)
4. Save map when done

**For Navigation:**
1. Click "Start Hardware"
2. Select saved map from dropdown
3. Click "Start Localization"
4. Click "Start Navigation"
5. Send goals via web interface or RViz

---

## 💿 Installation

### Prerequisites
```bash
# ROS2 Humble
sudo apt install ros-humble-desktop

# Required ROS2 packages
sudo apt install \
  ros-humble-robot-state-publisher \
  ros-humble-joint-state-publisher \
  ros-humble-controller-manager \
  ros-humble-diff-drive-controller \
  ros-humble-robot-localization \
  ros-humble-navigation2 \
  ros-humble-nav2-bringup \
  ros-humble-slam-toolbox \
  ros-humble-rosbridge-server
```

### Python Dependencies
```bash
./install_dependencies.sh
# Or manually:
pip3 install pillow numpy pyyaml
```

### Build Package
```bash
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
```

### Network Setup (for remote access)
```bash
# Allow ports 8080 (web) and 9090 (rosbridge)
sudo ufw allow 8080
sudo ufw allow 9090
```

---

## 📖 Usage

### Command Line Control

#### Start Individual Subsystems
```bash
# Hardware (motors, sensors, controllers)
ros2 launch diffdrive_description real_robot.launch.py

# SLAM (mapping mode)
ros2 launch slam_toolbox online_async_launch.py

# Localization (with saved map)
ros2 launch diffdrive_description localization_nav.launch.py \
  map:=/path/to/map.yaml

# Navigation
ros2 launch diffdrive_description navigation.launch.py
```

#### Control via ROS Services
```bash
# Start/stop subsystems
ros2 service call /start_hardware std_srvs/srv/Trigger
ros2 service call /start_slam std_srvs/srv/Trigger
ros2 service call /start_localization std_srvs/srv/Trigger
ros2 service call /start_navigation std_srvs/srv/Trigger

# Stop subsystems
ros2 service call /stop_hardware std_srvs/srv/Trigger
# ... (same for others)
```

### Teleoperation
```bash
# Keyboard teleop
ros2 run teleop_twist_keyboard teleop_twist_keyboard

# Joystick
ros2 launch teleop_twist_joy teleop-launch.py
```

---

## 🌐 Web Interface

### Dashboard Features

#### 1. **Subsystem Control**
- **Hardware** - Motors, sensors, controllers
- **SLAM** - Mapping mode
- **Localization** - AMCL with map selection
- **Navigation** - Nav2 stack

#### 2. **Live Map Visualization**
- Real-time occupancy grid display
- Robot position and orientation
- Laser scan overlay
- Waypoint markers

#### 3. **Map Management**
- **Save Current Map** - One-click map saving
- **Map Selector** - Choose map for localization
- **Custom naming** - Name your maps

#### 4. **Waypoint Management**
- **Add Waypoints** - Click on map to create
- **Load Waypoints** - Load from saved maps
- **Navigate** - Go to waypoint (Nav2 integration)
- **Visual markers** - See waypoints on map

#### 5. **Status Monitoring**
- Connection status indicator
- Live status log
- Subsystem health indicators

### Custom Ports
```bash
ros2 launch diffdrive_description robot_server.launch.py \
    rosbridge_port:=9091 \
    web_server_port:=8081
```

---

## 🗺️ Map & Waypoint Management

### Saving Maps

#### From Web Interface:
1. Start SLAM mode
2. Drive robot to build map
3. Click "💾 Save Current Map"
4. Enter name (optional) or use auto-generated timestamp
5. Map saved to `maps/` directory

#### From Command Line:
```bash
ros2 service call /save_current_map std_srvs/srv/Trigger
```

### Map Selection for Localization

#### From Web Interface:
1. Go to **Localization** section
2. Select map from dropdown (auto-populated)
3. Click "📍 Load Waypoints" (optional)
4. Click "Start Localization"

#### From Command Line:
```bash
# Publish selected map
ros2 topic pub /selected_map_for_localization std_msgs/msg/String \
  "data: '/path/to/map.yaml'" --once

# Start localization
ros2 service call /start_localization std_srvs/srv/Trigger
```

### Creating Waypoints

#### From Web Interface:
1. Click "📌 Add Waypoint"
2. Click desired location on map
3. Enter name, description, orientation
4. Click "Save Waypoint"
5. Waypoint appears as blue marker

#### Waypoint Data Format:
```json
{
  "map_name": "my_map",
  "waypoints": [
    {
      "id": "home",
      "name": "Home",
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "yaw": 0.0,
      "description": "Starting position",
      "type": "user"
    }
  ]
}
```

### Map Storage
```
maps/
├── map_database.json              # Master index
├── my_map_1/
│   ├── my_map_1.yaml             # Map metadata
│   ├── my_map_1.pgm              # Map image
│   └── waypoints.json            # Waypoints for this map
└── my_map_2/
    └── ...
```

---

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────┐
│                    Web Interface                        │
│         (HTML + JavaScript + ROSBridge)                 │
└─────────────────┬───────────────────────────────────────┘
                  │ WebSocket (port 9090)
                  ▼
┌─────────────────────────────────────────────────────────┐
│              ROSBridge Server                           │
└─────────────────┬───────────────────────────────────────┘
                  │ ROS2 Topics & Services
                  ▼
┌─────────────────────────────────────────────────────────┐
│            Robot Control Manager                        │
│  - Start/stop hardware, SLAM, localization, navigation  │
│  - Process management                                   │
└─────────────────┬───────────────────────────────────────┘
                  │
         ┌────────┴────────┬────────────┬─────────────┐
         ▼                 ▼            ▼             ▼
    ┌────────┐      ┌──────────┐  ┌─────────┐  ┌──────────┐
    │Hardware│      │   SLAM   │  │Localiz. │  │Navigation│
    │ Stack  │      │slam_toolbox│ │  AMCL   │  │  Nav2    │
    └────────┘      └──────────┘  └─────────┘  └──────────┘
         │
         ├─ ROS2 Control (diff_drive_controller)
         ├─ EKF (sensor fusion)
         ├─ YDLidar
         └─ IMU
```

### ROS2 Topics
- `/cmd_vel` - Velocity commands
- `/scan` - Laser scan data
- `/map` - Occupancy grid map
- `/odom` - Raw wheel odometry
- `/odometry/filtered` - EKF-fused odometry
- `/imu` - IMU sensor data
- `/joint_states` - Wheel joint states

### ROS2 Services
- `/start_hardware`, `/stop_hardware`
- `/start_slam`, `/stop_slam`
- `/start_localization`, `/stop_localization`
- `/start_navigation`, `/stop_navigation`
- `/save_current_map` - Save current map
- `/list_available_maps` - List saved maps

### Key Parameters
- `my_controllers.yaml` - Controller configuration
- `ekf_new.yaml` - Sensor fusion parameters
- `nav2_params.yaml` - Navigation parameters

---

## 🐛 Troubleshooting

### Web Interface Won't Connect
```bash
# Check if services are running
ros2 node list

# Check ports
netstat -an | grep -E "8080|9090"

# Check firewall
sudo ufw status
sudo ufw allow 8080
sudo ufw allow 9090

# Hard refresh browser
# Ctrl + Shift + R
```

### Maps Not Loading
```bash
# Check map database
cat ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/map_database.json

# List available maps service
ros2 service call /list_available_maps std_srvs/srv/Trigger

# Check topic
ros2 topic echo /available_maps_list --once
```

### Waypoints Not Loading
```bash
# Check if map_saver_service is running
ros2 node list | grep map_saver

# Test waypoint request
ros2 topic pub /request_map_waypoints std_msgs/msg/String "data: 'test'" --once
ros2 topic echo /map_waypoints

# Check browser console (F12) for JavaScript errors
```

### Localization Won't Start
```bash
# Error: "No map selected"
# Solution: Select a map from dropdown first

# Check if map path was published
ros2 topic echo /selected_map_for_localization --once

# Verify map file exists
ls /path/to/map.yaml
```

### Controllers Not Loading
```bash
# Check controller manager
ros2 control list_controllers

# Spawn controllers manually
ros2 run controller_manager spawner diff_cont
ros2 run controller_manager spawner joint_broad

# Check config file
cat config/my_controllers.yaml
```

---

## 📚 Documentation

### Detailed Guides
- **[Map Selection & Localization Guide](docs/MAP_SELECTION_LOCALIZATION_GUIDE.md)** - Complete guide for map selection system
- **[Troubleshooting](docs/TROUBLESHOOTING.md)** - Debugging tips and common issues

### Archived Documentation
- `docs/archive/` - Old documentation files (for reference)

### File Structure
```
differential_drive_amr/
├── README.md                      # This file
├── CMakeLists.txt                 # Build configuration
├── package.xml                    # Package metadata
├── install_dependencies.sh        # Dependency installer
│
├── docs/                          # Documentation
│   ├── MAP_SELECTION_LOCALIZATION_GUIDE.md
│   ├── TROUBLESHOOTING.md
│   └── archive/                   # Old docs
│
├── launch/                        # Launch files
│   ├── robot_server.launch.py    # Main server
│   ├── real_robot.launch.py      # Hardware
│   ├── localization_nav.launch.py
│   ├── navigation.launch.py
│   ├── ekf.launch.py
│   └── cmd_vel.launch.py
│
├── scripts/                       # Python nodes
│   ├── robot_control_manager.py  # Subsystem control
│   ├── map_saver_service.py      # Map & waypoints
│   ├── velocity_forwarder.py
│   ├── imu.py
│   └── print_access_info.py
│
├── config/                        # Configuration files
│   ├── my_controllers.yaml
│   ├── ekf_new.yaml
│   ├── nav2_params.yaml
│   └── [map files]
│
├── urdf/                          # Robot description
│   ├── my_robot.urdf.xacro
│   ├── mobile_base.xacro
│   ├── ros2_control.xacro
│   └── common_properties.xacro
│
├── web_interface/                 # Web dashboard
│   ├── index.html
│   └── control.js
│
├── rviz/                          # RViz configs
│   ├── robit.rviz
│   └── diffdrive_config.rviz
│
└── maps/                          # Saved maps
    ├── README.md
    ├── map_database.json
    └── [map folders]/
```

---

## 🔗 Resources

- **ROS2 Humble:** https://docs.ros.org/en/humble/
- **Nav2:** https://navigation.ros.org/
- **slam_toolbox:** http://wiki.ros.org/slam_toolbox
- **ROSBridge:** http://wiki.ros.org/rosbridge_suite

---

## 📄 License

TODO: License declaration

---

## 👥 Maintainer

- **Email:** amalshaji4540@gmail.com

---

## 🎯 Quick Reference Commands

```bash
# Launch everything
ros2 launch diffdrive_description robot_server.launch.py

# Web interface
http://<ROBOT_IP>:8080

# Save map
ros2 service call /save_current_map std_srvs/srv/Trigger

# List maps
ros2 service call /list_available_maps std_srvs/srv/Trigger

# Check status
ros2 node list
ros2 topic list
ros2 service list

# Rebuild
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
```

---

**Ready to Roll! 🚀**

For detailed information, see documentation in `docs/` folder.
