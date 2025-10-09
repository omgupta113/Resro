# 🐛 Debugging Robot Pose on Web Interface

If the robot appears in the wrong position or orientation on the web map, follow these steps:

## 1. Check Browser Console

Open your browser's Developer Tools (F12) and check the Console tab for:

```javascript
// Look for these log messages:
'TF Pose received:'        // Shows pose from TF transforms
'AMCL Pose received:'      // Shows pose from AMCL localization
'SLAM Pose received:'      // Shows pose from SLAM
'Drawing robot with pose:' // Shows what's being drawn
'Map grid coordinates:'    // Shows calculated map pixel position
'Canvas coordinates:'      // Shows final canvas position
```

## 2. Verify ROS Topics

On the robot, check if pose data is being published:

```bash
# Check TF transforms (most reliable)
ros2 run tf2_ros tf2_echo map base_footprint

# Check AMCL pose (if using localization)
ros2 topic echo /amcl_pose

# Check SLAM pose (if using SLAM)
ros2 topic echo /pose

# Check available transforms
ros2 run tf2_tools view_frames
```

## 3. Common Issues and Fixes

### Issue: Robot appears off the map

**Possible Causes:**
- Wrong map origin
- Coordinate frame mismatch
- Map not loaded properly

**Debug in Console:**
```javascript
// Check map origin
console.log('Map origin:', mapData.info.origin);
console.log('Robot pose:', robotPose);

// Verify coordinates are within map bounds
var mapX = (robotPose.position.x - mapData.info.origin.position.x) / mapData.info.resolution;
var mapY = (robotPose.position.y - mapData.info.origin.position.y) / mapData.info.resolution;
console.log('Calculated map coords:', mapX, mapY);
console.log('Map dimensions:', mapData.info.width, mapData.info.height);
```

### Issue: Robot pointing in wrong direction

**Possible Causes:**
- Quaternion to yaw conversion issue
- Canvas rotation direction
- IMU coordinate frame mismatch

**Test:**
```bash
# On robot, get current orientation
ros2 topic echo /imu/data --field orientation

# Compare with AMCL/SLAM
ros2 topic echo /amcl_pose --field pose.pose.orientation
```

**In Browser Console:**
```javascript
// Check yaw calculation
var q = robotPose.orientation;
var yaw = Math.atan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y * q.y + q.z * q.z));
console.log('Yaw (radians):', yaw);
console.log('Yaw (degrees):', yaw * 180 / Math.PI);
```

### Issue: Map appears flipped or mirrored

**Possible Causes:**
- Y-axis flip not handled correctly
- Occupancy grid orientation

**Current Fix Applied:**
The code now flips the Y-axis when reading the occupancy grid:
```javascript
var gridIndex = (height - 1 - y) * width + x; // Flip Y-axis
```

### Issue: Robot not updating

**Possible Causes:**
- ROSBridge not connected
- TF not broadcasting
- Wrong frame names

**Check:**
```bash
# Verify rosbridge is running
ros2 node list | grep rosbridge

# Check TF tree
ros2 run tf2_tools view_frames

# Verify frame names match
ros2 run tf2_ros tf2_echo map base_footprint
# Should NOT give "frame does not exist" error
```

## 4. Manual Testing in Browser Console

Once connected to the robot, try these commands in the browser console:

```javascript
// Check if robot pose is being received
console.log('Current robot pose:', robotPose);

// Check map data
console.log('Map info:', mapData.info);

// Force redraw
drawMap();

// Check TF subscription
console.log('ROS connected:', ros.isConnected);
```

## 5. Coordinate System Reference

### ROS Coordinate Frames:
- **map**: Fixed world frame
- **odom**: Odometry frame (drifts over time)
- **base_footprint**: Robot center on ground
- **base_link**: Robot base
- **imu_link**: IMU sensor

### Expected Transform Chain:
```
map -> odom -> base_footprint -> base_link -> sensors
```

### ROS Conventions:
- **X-axis**: Forward (red)
- **Y-axis**: Left (green)
- **Z-axis**: Up (blue)
- **Yaw**: Rotation around Z-axis
  - 0° = pointing along +X
  - 90° = pointing along +Y (left)
  - -90° = pointing along -Y (right)
  - 180° or -180° = pointing along -X (backwards)

## 6. Verification Steps

### Step 1: Verify Map Loading
- Map should appear in the web interface
- Check console for "Map received:" message
- Map dimensions and resolution should be logged

### Step 2: Verify Pose Reception
- Watch status log for "Robot pose updated" messages
- Console should show pose data with X, Y coordinates
- Values should be within reasonable range for your map

### Step 3: Verify Coordinate Transformation
```javascript
// In console, calculate expected position:
var expectedMapX = (robotPose.position.x - mapData.info.origin.position.x) / mapData.info.resolution;
var expectedMapY = (robotPose.position.y - mapData.info.origin.position.y) / mapData.info.resolution;

// Should be within [0, map_width] and [0, map_height]
console.log('Expected map pixel:', expectedMapX, expectedMapY);
console.log('Map size:', mapData.info.width, 'x', mapData.info.height);
```

### Step 4: Verify Visual Display
- Robot should appear as red triangle
- Green line shows forward direction
- Position text overlay shows X, Y, Yaw

## 7. Known Working Configuration

If everything is configured correctly, you should see:

1. **In RViz (on robot):**
   ```bash
   rviz2 -d ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/rviz/robit.rviz
   ```
   - Robot model displayed
   - Map shown
   - TF tree complete
   - Robot position matches map

2. **In Web Interface:**
   - Map displayed (gray = unknown, white = free, black = occupied)
   - Red triangle at robot position
   - Green line pointing forward
   - Pose text overlay showing current position

3. **Matching positions:**
   - RViz and Web should show robot at same location
   - Moving robot updates both displays
   - Orientation matches in both

## 8. Emergency Debugging Code

Add this to browser console for detailed debugging:

```javascript
// Enable verbose logging
console.log('=== DEBUGGING INFO ===');
console.log('ROS Connected:', ros ? ros.isConnected : 'No ROS object');
console.log('Map Data:', mapData ? 'Loaded' : 'Not loaded');
console.log('Robot Pose:', robotPose ? 'Available' : 'Not available');

if (mapData) {
    console.log('Map dimensions:', mapData.info.width, 'x', mapData.info.height);
    console.log('Map resolution:', mapData.info.resolution, 'm/pixel');
    console.log('Map origin:', mapData.info.origin.position);
}

if (robotPose) {
    console.log('Robot X:', robotPose.position.x, 'm');
    console.log('Robot Y:', robotPose.position.y, 'm');
    console.log('Robot orientation:', robotPose.orientation);

    var q = robotPose.orientation;
    var yaw = Math.atan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y * q.y + q.z * q.z));
    console.log('Robot yaw:', yaw, 'rad =', (yaw * 180 / Math.PI).toFixed(1), 'deg');
}

// Try to redraw
if (mapData && robotPose) {
    console.log('Attempting redraw...');
    drawMap();
}
```

## 9. Still Not Working?

If the issue persists:

1. **Clear browser cache** - Old JavaScript may be cached
2. **Check coordinate frame names** - Must match your robot config:
   ```bash
   # In robot_server.launch.py or real_robot.launch.py
   base_link_frame: base_footprint  # Must match TF
   ```
3. **Verify EKF is running** - Provides smooth pose estimates
4. **Check map-odom-base_footprint chain** - Must be complete
5. **Look for transform errors**:
   ```bash
   ros2 run tf2_ros tf2_monitor
   ```

## 10. Report Issues

If you find a bug, include:
- Browser console output (copy full log)
- Output of `ros2 topic echo /amcl_pose` or `/pose`
- Output of `ros2 run tf2_ros tf2_echo map base_footprint`
- Screenshot of RViz showing correct position
- Screenshot of web interface showing wrong position
