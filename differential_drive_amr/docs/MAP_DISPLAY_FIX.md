# Map Display Fix - SLAM vs Localization

## 🐛 Problem

**Issue**: Map visible in SLAM mode but not in localization mode on web interface

### Root Cause

Different QoS (Quality of Service) settings between publishers:

| Mode | Publisher | QoS Durability | Description |
|------|-----------|----------------|-------------|
| **SLAM** | slam_toolbox | `volatile` | Default - no latching |
| **Localization** | map_server | `transient_local` | Latched - saves last message |

The web interface was subscribing with default QoS (`volatile`), which couldn't receive `transient_local` messages from map_server.

---

## ✅ Solution

Updated web interface to subscribe with **`transient_local`** QoS, which is compatible with both publishers.

### Code Change

**File**: `web_interface/control.js:200-209`

```javascript
var mapListener = new ROSLIB.Topic({
    ros: ros,
    name: '/map',
    messageType: 'nav_msgs/msg/OccupancyGrid',
    qos: {
        durability: 'transient_local',  // Latched - gets last published map
        reliability: 'reliable',         // Guaranteed delivery
        depth: 10                        // Queue size
    }
});
```

### Why This Works

**QoS Compatibility Matrix:**

| Subscriber QoS | Publisher QoS (volatile) | Publisher QoS (transient_local) |
|----------------|--------------------------|----------------------------------|
| `volatile` | ✅ Compatible | ❌ **Incompatible** |
| `transient_local` | ✅ Compatible | ✅ Compatible |

**Result**: `transient_local` subscriber works with both publisher types!

---

## 🎯 Benefits

### SLAM Mode (slam_toolbox)
- ✅ Map updates in real-time
- ✅ Continuous map building visible
- ✅ No change in behavior

### Localization Mode (map_server)
- ✅ **Map loads immediately** upon subscription
- ✅ Gets latched map without waiting for new publication
- ✅ Instant visualization when switching to localization

---

## 🧪 Testing

### Test 1: SLAM Mode
```bash
# Terminal 1: Start hardware
ros2 launch diffdrive_description real_robot.launch.py

# Terminal 2: Start SLAM
ros2 launch slam_toolbox online_async_launch.py

# Web Interface:
# 1. Open http://<ROBOT_IP>:8080
# 2. Connect to ROS
# 3. Map should appear and update in real-time
```

**Expected**: ✅ Map visible and updating

### Test 2: Localization Mode
```bash
# Terminal 1: Start robot server
ros2 launch diffdrive_description robot_server.launch.py

# Web Interface:
# 1. Open http://<ROBOT_IP>:8080
# 2. Connect to ROS
# 3. Select a saved map
# 4. Click "Start Localization"
# 5. Map should appear immediately
```

**Expected**: ✅ Map visible immediately after localization starts

### Test 3: Mode Switching
```bash
# 1. Start in SLAM mode (map visible)
# 2. Stop SLAM
# 3. Start localization with saved map
# 4. Map should switch to saved map
```

**Expected**: ✅ Smooth transition between modes

---

## 🔍 Verification Commands

### Check Map Publishing
```bash
# See map topic info (should show QoS settings)
ros2 topic info /map -v

# Echo map to verify it's being published
ros2 topic echo /map --once

# Check QoS of map_server
ros2 node info /map_server | grep -A 10 "Publishers"
```

### Monitor ROSBridge
```bash
# Check ROSBridge logs for subscription
ros2 node info /rosbridge_websocket

# See if map data is flowing
ros2 topic hz /map
```

### Browser Console
Open browser DevTools (F12) and check:
```javascript
// Should see these logs:
// "📡 Subscribing to /map topic (QoS: transient_local)..."
// "🗺️ Map received: 384x384 (resolution: 0.05m)"
// "Map data: {info: {...}, data: [...]}"
```

---

## 📊 QoS Explanation

### What is `transient_local`?

**Durability QoS** determines how messages are stored:

| Setting | Behavior | Use Case |
|---------|----------|----------|
| `volatile` | No message history | Real-time data (sensor streams) |
| `transient_local` | Last message saved | Configuration, maps, static data |

### Why Map Server Uses `transient_local`

1. **Efficiency**: Map is static during localization - no need to republish
2. **Late Joiners**: New subscribers get map immediately without request
3. **Bandwidth**: Saves network traffic - map only published once
4. **Reliability**: Guarantees subscribers receive the map

### Nav2 Configuration

**File**: `config/nav2_params.yaml:305`

```yaml
map_server:
  ros__parameters:
    yaml_filename: "/path/to/map.yaml"
    # This makes map_server publish with transient_local QoS
```

Internally, map_server publishes with:
```cpp
rclcpp::QoS map_qos(rclcpp::KeepLast(1));
map_qos.transient_local();  // Latching behavior
map_qos.reliable();
```

---

## 🚨 Common Issues

### Issue 1: Map Still Not Visible

**Symptoms**:
- No error in console
- Status log shows "Subscribing to /map topic"
- Black screen in map viewer

**Solution**:
```bash
# 1. Check if map is being published
ros2 topic hz /map
# Should show: average rate: X.XXX

# 2. Verify map_server is running
ros2 node list | grep map_server

# 3. Hard refresh browser
# Ctrl + Shift + R (clear cache)

# 4. Check ROSBridge connection
ros2 topic list | grep rosbridge
```

### Issue 2: Map Flickers or Disappears

**Symptoms**:
- Map appears then disappears
- Intermittent visibility

**Solution**:
```javascript
// Check browser console for errors
// May indicate QoS mismatch - verify web_interface/control.js has correct QoS
```

### Issue 3: Wrong Map Displayed

**Symptoms**:
- Old SLAM map shown instead of selected localization map

**Solution**:
```bash
# 1. Stop SLAM completely before starting localization
ros2 service call /stop_slam std_srvs/srv/Trigger

# 2. Wait for SLAM to fully shutdown
sleep 2

# 3. Start localization
ros2 service call /start_localization std_srvs/srv/Trigger
```

---

## 🔗 Related Topics

### ROS2 QoS Documentation
- **QoS Overview**: https://docs.ros.org/en/humble/Concepts/Intermediate/About-Quality-of-Service-Settings.html
- **QoS Policies**: https://docs.ros.org/en/humble/Concepts/Intermediate/About-Quality-of-Service-Settings.html#qos-policies

### Nav2 Map Server
- **Map Server Docs**: https://navigation.ros.org/configuration/packages/configuring-map-server.html
- **Map Server Parameters**: https://github.com/ros-planning/navigation2/tree/main/nav2_map_server

### ROSBridge QoS
- **ROSBridge Suite**: http://wiki.ros.org/rosbridge_suite
- **ROSLIB.js QoS**: https://github.com/RobotWebTools/roslibjs

---

## ✅ Success Criteria

Your fix is working if:

- [x] Map visible in SLAM mode (real-time updates)
- [x] Map visible in localization mode (static map)
- [x] Web interface logs show "QoS: transient_local"
- [x] No errors in browser console
- [x] Smooth switching between modes
- [x] Map appears immediately after starting localization

---

## 📝 Summary

| Before | After |
|--------|-------|
| ❌ SLAM: Map visible | ✅ SLAM: Map visible |
| ❌ Localization: No map | ✅ Localization: Map visible |
| ❌ Default QoS (volatile) | ✅ transient_local QoS |
| ❌ Incompatible with map_server | ✅ Compatible with both |

**One-line fix**: Changed web interface map subscription from default QoS to `transient_local`, making it compatible with both SLAM and localization publishers.

---

**Date**: 2025-01-15
**Issue**: Map not visible in localization mode
**Fix**: QoS compatibility update in web interface
**Status**: ✅ Resolved
