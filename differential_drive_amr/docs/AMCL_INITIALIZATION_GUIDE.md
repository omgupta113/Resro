# AMCL Initialization with Waypoints Guide

## 📋 Overview

This guide explains how to initialize AMCL (Adaptive Monte Carlo Localization) with a known starting position using saved waypoints from your map database.

## 🎯 Purpose

### Problem Solved
- **Without Initial Pose**: AMCL starts with particles spread randomly across the entire map, requiring the robot to move around until it localizes
- **With Initial Pose**: AMCL starts with particles concentrated around a known position, achieving instant localization

### Use Cases
- Robot starts at a known charging station or parking spot
- Resuming navigation after a reboot
- Faster localization in large environments
- Reducing uncertainty during startup

---

## 🏗️ Architecture

### System Components

```
┌────────────────────────────────────────┐
│         Web Interface                  │
│  - Select Map                          │
│  - Select Initial Pose Waypoint        │
│  - Start Localization Button           │
└─────────────┬──────────────────────────┘
              │ Topic: /initialize_amcl_with_waypoint
              ▼
┌────────────────────────────────────────┐
│    amcl_initializer.py Node            │
│  - Reads map database                  │
│  - Loads waypoint from waypoints.json  │
│  - Converts waypoint to PoseWithCov    │
└─────────────┬──────────────────────────┘
              │ Topic: /initialpose
              ▼
┌────────────────────────────────────────┐
│         AMCL Node                      │
│  - Receives initial pose               │
│  - Initializes particle filter         │
│  - Begins localization                 │
└────────────────────────────────────────┘
```

### Key Topics
- `/initialize_amcl_with_waypoint` (std_msgs/String) - Initialization request with map name and waypoint ID
- `/initialpose` (geometry_msgs/PoseWithCovarianceStamped) - AMCL's initial pose input
- `/amcl_pose` (geometry_msgs/PoseWithCovarianceStamped) - AMCL's estimated pose output

---

## 🚀 Usage

### Method 1: Web Interface (Recommended)

#### Step-by-Step:

1. **Connect to Robot**
   ```
   Open browser: http://<ROBOT_IP>:8080
   Click "Connect"
   ```

2. **Select Map**
   ```
   In Localization section:
   - Click "🔄 Refresh Maps" to load available maps
   - Select your map from dropdown
   ```

3. **Select Initial Pose (Optional)**
   ```
   After selecting map, waypoints auto-load:
   - Waypoint dropdown appears
   - Select a waypoint (e.g., "Home", "Charging Station")
   - OR leave as "Let AMCL localize (default)" for random initialization
   ```

4. **Start Localization**
   ```
   Click "Start Localization"
   - Map server and AMCL launch
   - If waypoint selected: Robot initializes at that position
   - If no waypoint: AMCL uses global localization
   ```

5. **Verify Initialization**
   ```
   Watch status log for:
   ✅ "AMCL initialization request sent for waypoint: home"
   ✅ "Published initial pose: x=0.00, y=0.00, yaw=0.00"

   On map viewer:
   - Robot marker should appear at initial pose
   - Particle cloud should be concentrated (not spread out)
   ```

### Method 1b: Re-initialize AMCL (After Localization Started)

**New Feature**: You can now re-initialize AMCL pose **after localization has already started** without stopping the localization subsystem.

#### When to Use:
- Robot loses localization (particles spread out)
- You manually moved the robot to a known waypoint position
- AMCL is stuck in wrong location
- Recovery from kidnapped robot problem

#### Step-by-Step:

1. **Ensure Localization is Running**
   ```
   Localization card should show green indicator
   ```

2. **Find the Re-initialization Section**
   ```
   Below the Start/Stop buttons, you'll see:
   "🎯 Re-initialize AMCL Pose" section (yellow background)
   ```

3. **Select Waypoint**
   ```
   From the dropdown:
   - All waypoints from current map are listed
   - Shows position coordinates for reference
   - Select the waypoint matching robot's current position
   ```

4. **Click "Set AMCL Pose to Waypoint"**
   ```
   - AMCL receives new initial pose
   - Particles concentrate around selected waypoint
   - Localization continues without restart
   ```

5. **Verify Re-initialization**
   ```
   Status log shows:
   🎯 "Re-initializing AMCL with waypoint: charging_station"
   📍 "Position: X=2.50, Y=1.20, Yaw=1.57"
   ✅ "AMCL initialization request sent for waypoint: charging_station"

   Map viewer:
   - Robot marker jumps to new position
   - Particle cloud re-concentrates
   ```

### Method 2: Command Line

#### Publish Initialization Request:

```bash
ros2 topic pub /initialize_amcl_with_waypoint std_msgs/msg/String \
  "data: '{\"map_name\": \"office_map\", \"waypoint_id\": \"home\"}'" \
  --once
```

#### Direct Initial Pose (Manual):

```bash
ros2 topic pub /initialpose geometry_msgs/msg/PoseWithCovarianceStamped \
  "{
    header: {frame_id: 'map'},
    pose: {
      pose: {
        position: {x: 0.0, y: 0.0, z: 0.0},
        orientation: {x: 0.0, y: 0.0, z: 0.0, w: 1.0}
      },
      covariance: [0.25, 0.0, 0.0, 0.0, 0.0, 0.0,
                   0.0, 0.25, 0.0, 0.0, 0.0, 0.0,
                   0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                   0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                   0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                   0.0, 0.0, 0.0, 0.0, 0.0, 0.06853]
    }
  }" \
  --once
```

---

## 📂 Waypoint Data Format

### Waypoints JSON Structure

File location: `maps/<map_name>/waypoints.json`

```json
{
  "map_name": "office_floor1",
  "created_date": "2025-01-15T10:30:00",
  "last_modified": "2025-01-15T10:30:00",
  "waypoints": [
    {
      "id": "home",
      "name": "Home Position",
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "yaw": 0.0,
      "description": "Starting position near entrance",
      "type": "user",
      "created_date": "2025-01-15T10:30:00"
    },
    {
      "id": "charging_station",
      "name": "Charging Station",
      "x": -2.5,
      "y": 3.2,
      "z": 0.0,
      "yaw": 1.57,
      "description": "Docking station for recharging",
      "type": "user",
      "created_date": "2025-01-15T10:35:00"
    }
  ]
}
```

### Fields Explanation

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique identifier (e.g., "home", "desk_a") |
| `name` | string | Human-readable name |
| `x, y, z` | float | Position in map frame (meters) |
| `yaw` | float | Orientation in radians (rotation around Z-axis) |
| `description` | string | Optional description |
| `type` | string | "user" or "default" |
| `created_date` | string | ISO timestamp |

---

## ⚙️ Configuration

### AMCL Initial Pose Covariance

The `amcl_initializer.py` node uses these covariance values:

```python
covariance[0] = 0.25      # x variance (0.5m std dev)
covariance[7] = 0.25      # y variance (0.5m std dev)
covariance[35] = 0.06853  # yaw variance (15 degrees std dev)
```

**Meaning:**
- Robot position uncertainty: ±0.5 meters
- Robot orientation uncertainty: ±15 degrees

**To Adjust:**
- **Higher confidence** (robot placed precisely): Decrease values
- **Lower confidence** (approximate placement): Increase values

Edit in `scripts/amcl_initializer.py:139-141`

### Initialization Timing

The web interface waits **3 seconds** after starting localization before sending initial pose.

```javascript
// control.js:1096-1098
setTimeout(function() {
    initializeAmclWithWaypoint(selectedMapName, selectedWaypointId);
}, 3000);  // Wait 3 seconds for AMCL to start
```

**Why?**
- AMCL node needs time to fully initialize
- Map server needs to publish map data
- Lifecycle manager needs to activate nodes

**To Adjust:**
- Increase if AMCL initialization is slow
- Decrease if your system is fast

---

## 🐛 Troubleshooting

### Initial Pose Not Applied

**Symptoms:**
- Robot marker doesn't appear at expected position
- Particles still spread across entire map
- No log message confirming initialization

**Solutions:**

1. **Check AMCL is running:**
   ```bash
   ros2 node list | grep amcl
   ```

2. **Check initializer node is running:**
   ```bash
   ros2 node list | grep amcl_initializer
   ```

3. **Verify topic is being published:**
   ```bash
   ros2 topic echo /initialize_amcl_with_waypoint
   ros2 topic echo /initialpose
   ```

4. **Check waypoint exists:**
   ```bash
   # List waypoints for a map
   ros2 service call /get_map_waypoints \
     diffdrive_description/srv/GetMapWaypoints \
     "{map_name: 'your_map_name'}"
   ```

5. **Increase initialization delay:**
   - Edit `control.js` line 1098
   - Change `3000` to `5000` (5 seconds)

### Wrong Initial Position

**Symptoms:**
- Robot appears at wrong location on map
- Position doesn't match saved waypoint

**Solutions:**

1. **Verify waypoint coordinates:**
   ```bash
   cat ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/<map_name>/waypoints.json
   ```

2. **Check map origin:**
   ```bash
   cat ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/<map_name>/<map_name>.yaml
   ```

3. **Ensure correct frame_id:**
   - All waypoints should be in `map` frame
   - Check AMCL parameter: `global_frame_id: "map"`

### Waypoints Not Loading in Web Interface

**Symptoms:**
- Initial Pose dropdown doesn't appear
- No waypoints shown after map selection

**Solutions:**

1. **Check browser console:**
   - Press F12 in browser
   - Look for JavaScript errors in Console tab

2. **Verify map has waypoints:**
   ```bash
   ros2 service call /get_map_waypoints \
     diffdrive_description/srv/GetMapWaypoints \
     "{map_name: 'your_map_name'}"
   ```

3. **Refresh maps list:**
   - Click "🔄 Refresh Maps" button
   - Re-select your map

4. **Check ROS connection:**
   - Ensure green "✅ Connected to Robot" status
   - Verify ROSBridge is running: `ros2 node list | grep rosbridge`

---

## 🔧 Advanced Usage

### Programmatic Initialization (Python)

```python
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import PoseWithCovarianceStamped
import math

class InitialPoseSetter(Node):
    def __init__(self):
        super().__init__('initial_pose_setter')
        self.pub = self.create_publisher(
            PoseWithCovarianceStamped,
            '/initialpose',
            10
        )

    def set_initial_pose(self, x, y, yaw):
        pose = PoseWithCovarianceStamped()
        pose.header.stamp = self.get_clock().now().to_msg()
        pose.header.frame_id = 'map'

        pose.pose.pose.position.x = x
        pose.pose.pose.position.y = y
        pose.pose.pose.position.z = 0.0

        # Convert yaw to quaternion
        pose.pose.pose.orientation.x = 0.0
        pose.pose.pose.orientation.y = 0.0
        pose.pose.pose.orientation.z = math.sin(yaw / 2.0)
        pose.pose.pose.orientation.w = math.cos(yaw / 2.0)

        # Set covariance
        pose.pose.covariance = [0.0] * 36
        pose.pose.covariance[0] = 0.25   # x
        pose.pose.covariance[7] = 0.25   # y
        pose.pose.covariance[35] = 0.06853  # yaw

        self.pub.publish(pose)
        self.get_logger().info(f'Published initial pose: ({x}, {y}, {yaw})')

# Usage
rclpy.init()
node = InitialPoseSetter()
node.set_initial_pose(0.0, 0.0, 0.0)  # x, y, yaw
rclpy.shutdown()
```

### Launch File Integration

Add to your custom launch file:

```python
from launch_ros.actions import Node

amcl_initializer = Node(
    package='diffdrive_description',
    executable='amcl_initializer.py',
    name='amcl_initializer',
    output='screen',
    parameters=[{
        'use_sim_time': False
    }]
)

# Add to LaunchDescription
return LaunchDescription([
    # ... other nodes ...
    amcl_initializer,
])
```

---

## 📊 Performance Comparison

### Without Initial Pose
- **Time to Localize**: 30-60 seconds (depends on environment)
- **Particle Count**: 2000 particles spread globally
- **CPU Usage**: High initially (particle updates across entire map)
- **Movement Required**: Robot must move/rotate to gather data

### With Initial Pose
- **Time to Localize**: 1-5 seconds
- **Particle Count**: 2000 particles concentrated locally
- **CPU Usage**: Lower (particles in small region)
- **Movement Required**: Minimal (already at known position)

---

## 🎓 Best Practices

1. **Create Strategic Waypoints**
   - Charging/docking stations
   - Common start positions
   - Entry/exit points
   - Handoff locations

2. **Name Waypoints Clearly**
   - Use descriptive names: "charging_dock", not "waypoint_1"
   - Include location context: "office_entrance", "warehouse_bay_3"

3. **Accurate Placement**
   - Place robot at exact waypoint position before creating
   - Verify coordinates match physical location
   - Test initialization multiple times

4. **Covariance Tuning**
   - Start with default values (0.25, 0.25, 0.06853)
   - Increase if robot frequently fails to localize
   - Decrease if robot is placed very precisely

5. **Fallback Strategy**
   - Always test "no initial pose" mode
   - AMCL should still work (just slower)
   - Don't depend solely on initial pose

---

## 📚 Related Documentation

- **Main README**: `../README.md`
- **Map Selection Guide**: `MAP_SELECTION_LOCALIZATION_GUIDE.md`
- **Troubleshooting**: `TROUBLESHOOTING.md`
- **AMCL Parameters**: `../config/nav2_params.yaml` (lines 1-40)

---

## 🔗 References

- **AMCL ROS2 Docs**: https://navigation.ros.org/configuration/packages/configuring-amcl.html
- **Initial Pose Topic**: https://docs.ros.org/en/humble/p/geometry_msgs/interfaces/msg/PoseWithCovarianceStamped.html
- **Particle Filter Explanation**: https://navigation.ros.org/tutorials/docs/navigation2_with_slam.html

---

**Last Updated**: 2025-01-15
**Maintainer**: differential_drive_amr team
