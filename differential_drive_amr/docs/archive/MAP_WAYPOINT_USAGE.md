# 🗺️ Map Saving and Waypoint Management Guide

Complete guide for using the map saving and waypoint management features via the web interface.

## Overview

The web interface now includes:
- **Map Saving**: Save current SLAM/localization map with one click
- **Waypoint Management**: Click on map to create named waypoints
- **Visual Markers**: See waypoints displayed on the map
- **Navigation**: Send robot to waypoints (when integrated with Nav2)

---

## 🚀 Getting Started

### 1. Build and Launch

```bash
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash

# Launch the robot server (includes map saver service)
ros2 launch diffdrive_description robot_server.launch.py
```

### 2. Access Web Interface

Open browser to `http://<ROBOT_IP>:8080` and connect to ROSBridge.

---

## 💾 Saving Maps

### How to Save a Map

1. **Start Mapping Mode:**
   - Click "Start Hardware"
   - Click "Start SLAM"
   - Drive robot around to build map

2. **Save the Map:**
   - When satisfied with the map, click "💾 Save Current Map" button
   - Map is automatically saved with timestamp name: `map_YYYYMMDD_HHMMSS`
   - You'll see a success message with the save location

3. **Map Files Created:**
   ```
   maps/map_20251008_143022/
   ├── map_20251008_143022.yaml    # Map metadata
   ├── map_20251008_143022.pgm     # Map image
   └── waypoints.json               # Waypoint database (initially empty)
   ```

### Saved Map Location

Maps are saved in:
```
~/robit/robit_ws/src/differential_drive_amr/maps/
```

Or after installation:
```
~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/
```

### Map Database

A master database is maintained at:
```json
maps/map_database.json
```

Contains index of all saved maps:
```json
{
  "maps": [
    {
      "name": "map_20251008_143022",
      "path": "/path/to/map/directory",
      "created_date": "2025-10-08T14:30:22",
      "yaml_file": "map_20251008_143022.yaml",
      "pgm_file": "map_20251008_143022.pgm",
      "waypoints_file": "waypoints.json"
    }
  ]
}
```

---

## 📍 Managing Waypoints

### Adding Waypoints

1. **Enable Waypoint Mode:**
   - Click "📌 Add Waypoint (Click on Map)" button
   - Button turns orange: "🎯 Click on Map to Set Location"
   - Cursor changes to crosshair

2. **Select Location:**
   - Click anywhere on the map
   - Coordinates are automatically calculated
   - Waypoint form appears

3. **Enter Waypoint Details:**
   - **Name**: Required (e.g., "Home", "Desk A", "Charging Station")
   - **Description**: Optional (e.g., "Main entrance", "Delivery point")
   - **X, Y**: Auto-filled from map click (read-only)
   - **Yaw**: Robot orientation in radians (0.0 = facing +X direction)

4. **Save Waypoint:**
   - Click "Save Waypoint"
   - Waypoint appears as blue marker on map
   - Waypoint added to list

### Viewing Waypoints

Click "📋 View All Waypoints" to see list of all saved waypoints:
- Shows name, coordinates, yaw angle, description
- Buttons for "Go" (navigate) and "Delete"

### Deleting Waypoints

- Click "Delete" button next to waypoint in list
- Confirm deletion
- Waypoint removed from map and list

### Navigating to Waypoints

Click "Go" button next to waypoint to send navigation goal.

**Note:** Full Nav2 integration will send goal pose to `/navigate_to_pose` action server.

---

## 🎨 Visual Elements

### Map Display

- **White**: Free space (robot can navigate)
- **Black**: Occupied (walls, obstacles)
- **Gray**: Unknown (not yet explored)

### Robot Display

- **Red Triangle**: Robot body
- **Green Line**: Forward direction
- **Text Overlay**: Current X, Y, Yaw

### Waypoint Display

- **Blue Circle**: Waypoint marker
- **Black Text**: Waypoint name above marker

---

## 📊 Waypoint JSON Format

Waypoints are stored in `waypoints.json` for each map:

```json
{
  "map_name": "map_20251008_143022",
  "created_date": "2025-10-08T14:30:22",
  "last_modified": "2025-10-08T15:45:10",
  "waypoints": [
    {
      "id": "home",
      "name": "Home",
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "yaw": 0.0,
      "description": "Starting position",
      "type": "default",
      "created_date": "2025-10-08T14:30:22"
    },
    {
      "id": "desk_a",
      "name": "Desk A",
      "x": 2.5,
      "y": 3.2,
      "z": 0.0,
      "yaw": 1.57,
      "description": "Delivery point A",
      "type": "user",
      "created_date": "2025-10-08T14:45:30"
    }
  ]
}
```

### Field Descriptions

- **id**: Auto-generated from name (lowercase, underscores)
- **name**: Display name (user-provided)
- **x, y, z**: Position in meters (world coordinates)
- **yaw**: Orientation in radians (0 = facing +X)
- **description**: Optional description
- **type**: `default` (pre-defined) or `user` (manually added)
- **created_date**: ISO timestamp

---

## 🔧 Advanced Usage

### Loading Saved Maps

Use saved maps for localization:

```bash
ros2 launch diffdrive_description localization_nav.launch.py \
    map:=~/robit/robit_ws/src/differential_drive_amr/maps/map_20251008_143022/map_20251008_143022.yaml
```

### Exporting Waypoints

Waypoints are in standard JSON format and can be:
- Edited manually in text editor
- Imported/exported between maps
- Used by custom navigation scripts
- Integrated with fleet management systems

### Programmatic Access

Access waypoints via Python:

```python
import json

# Load waypoints
with open('maps/map_20251008_143022/waypoints.json', 'r') as f:
    data = json.load(f)
    waypoints = data['waypoints']

# Send robot to first waypoint
wp = waypoints[0]
print(f"Navigate to: {wp['name']} at ({wp['x']}, {wp['y']})")
```

---

## 🐛 Troubleshooting

### Map Won't Save

**Problem:** "No map data available" error

**Solutions:**
- Ensure SLAM or localization is running
- Check `/map` topic is publishing: `ros2 topic echo /map --once`
- Verify map_saver_service node is running: `ros2 node list | grep map_saver`

### Can't Click on Map

**Problem:** Waypoint mode doesn't respond to clicks

**Solutions:**
- Ensure waypoint mode is enabled (orange button)
- Check browser console for errors (F12)
- Verify map is loaded and visible
- Try refreshing browser page

### Waypoints Not Showing

**Problem:** Saved waypoints don't appear on map

**Solutions:**
- Click "📋 View All Waypoints" to refresh
- Check waypoints.json file exists and has valid JSON
- Verify coordinates are within map bounds
- Redraw map by clicking "Reset View"

### Wrong Waypoint Location

**Problem:** Waypoint appears at wrong position

**Solutions:**
- Check map origin and resolution in .yaml file
- Verify coordinate transformation in browser console
- Ensure robot is properly localized before adding waypoints
- Use RViz to verify waypoint positions

---

## 🎯 Best Practices

### Naming Waypoints

- Use descriptive names: "Kitchen", "Loading Bay", "Charging Station"
- Avoid special characters
- Keep names short for map display
- Use consistent naming convention

### Waypoint Organization

- Group related waypoints: "Desk_A", "Desk_B", "Desk_C"
- Add descriptions for complex locations
- Set appropriate yaw angles for docking/delivery
- Test navigation to each waypoint

### Map Management

- Save maps frequently during development
- Use descriptive timestamps or names
- Keep backup copies of important maps
- Clean up old/unused maps periodically

---

## 📝 ROS2 Service Interface

### Save Map Service

```bash
# Service name
/save_current_map

# Service type
std_srvs/srv/Trigger

# Call from command line
ros2 service call /save_current_map std_srvs/srv/Trigger

# Response
success: true
message: "Map saved successfully as 'map_20251008_143022' in /path/to/maps/map_20251008_143022"
```

---

## 🚀 Future Enhancements

Potential features to add:

- [ ] Load saved maps from web interface
- [ ] Edit existing waypoints
- [ ] Import/export waypoint sets
- [ ] Waypoint categories/tags
- [ ] Patrol routes (sequences of waypoints)
- [ ] Waypoint approach constraints (tolerance, orientation)
- [ ] Visual path planning between waypoints
- [ ] Multi-map support (different floors/areas)
- [ ] Collaborative waypoint editing
- [ ] Integration with Nav2 action server for autonomous navigation

---

## 📚 Related Documentation

- [QUICK_START.md](QUICK_START.md) - Basic server setup
- [README_SERVER_SETUP.md](README_SERVER_SETUP.md) - Detailed configuration
- [DEBUGGING_WEB_POSE.md](DEBUGGING_WEB_POSE.md) - Troubleshooting pose issues
- [maps/README.md](maps/README.md) - Map directory structure

---

## ✅ Quick Reference

```bash
# Build and launch
colcon build --packages-select diffdrive_description && source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py

# Access web interface
http://<ROBOT_IP>:8080

# Check services
ros2 service list | grep save
ros2 service call /save_current_map std_srvs/srv/Trigger

# View saved maps
ls ~/robit/robit_ws/src/differential_drive_amr/maps/

# Check map database
cat ~/robit/robit_ws/src/differential_drive_amr/maps/map_database.json
```
