# 🗺️ Quick Reference: Map Selection & Waypoint Loading

## 🚀 How to Use (4 Simple Steps)

### 1. **Connect to Robot**
```
Open: http://<ROBOT_IP>:8080
Click: "Connect" button
```
→ Maps auto-load into dropdown

### 2. **Select Map**
```
Localization section → Map dropdown → Choose map
```

### 3. **Load Waypoints** (Optional)
```
Click: "📍 Load Waypoints"
```
→ Waypoints appear in list

### 4. **Start Localization**
```
Click: "Start Localization"
```
→ Robot localizes on selected map

---

## 🎯 Available Methods

| Method | Description | Use When |
|--------|-------------|----------|
| **Web UI Dropdown** ✅ | Select from dropdown, click start | Normal use (IMPLEMENTED) |
| Custom Service | Call service with map parameter | Scripting/automation |
| ROS Parameters | Set param, then start | Command-line control |
| File-based | Write map path to file | Legacy systems |

---

## 📊 What Was Implemented

### Backend Services Added:

1. **`/list_available_maps`** - Lists all saved maps
2. **`/available_maps_list`** - Topic with map data
3. **`/request_map_waypoints`** - Request waypoints for map
4. **`/map_waypoints`** - Topic with waypoint data
5. **`/selected_map_for_localization`** - Send selected map
6. Modified `/start_localization` to require map selection

### Frontend Features Added:

1. **Map selector dropdown** in Localization section
2. **"Refresh Maps" button** to reload map list
3. **"Load Waypoints" button** to load associated waypoints
4. **Waypoint display panel** showing loaded waypoints with "Go" buttons
5. **Auto-load maps** when ROS connection established
6. **Error handling** for missing maps/waypoints

---

## 🎨 UI Changes

### Before:
```
┌─────────────────────────────────┐
│ Localization                    │
│ [Start] [Stop]                  │
└─────────────────────────────────┘
```

### After:
```
┌──────────────────────────────────────────────┐
│ Localization                                 │
│                                              │
│ Select Map: [test ▼]                        │
│ [🔄 Refresh Maps] [📍 Load Waypoints]       │
│                                              │
│ [Start Localization] [Stop]                 │
└──────────────────────────────────────────────┘
```

---

## 📡 Data Flow Summary

```
User Selects Map
       ↓
Frontend sends to /selected_map_for_localization
       ↓
Backend stores map path
       ↓
User clicks "Start Localization"
       ↓
Backend launches: localization_nav.launch.py map:=/path/to/map.yaml
       ↓
AMCL + map_server start with selected map
```

---

## 🧪 Quick Test

```bash
# Terminal 1: Launch
ros2 launch diffdrive_description robot_server.launch.py

# Browser: http://<ROBOT_IP>:8080
1. Connect to ROS (maps auto-load)
2. Select map from dropdown
3. Click "Load Waypoints"
4. Click "Start Localization"

# Terminal 2: Verify
ros2 node list | grep -E "amcl|map_server"
# Should show both nodes running
```

---

## ⚠️ Important Notes

1. **Must select map** before starting localization
2. **Maps auto-load** on connection (wait 1 second)
3. **Waypoints are optional** - can start localization without loading them
4. **Hard refresh** browser (Ctrl+Shift+R) after code changes

---

## 📂 Files Modified

**Backend:**
- `scripts/map_saver_service.py` (+80 lines)
- `scripts/robot_control_manager.py` (+50 lines)

**Frontend:**
- `web_interface/index.html` (+7 lines)
- `web_interface/control.js` (+220 lines)

**Documentation:**
- `MAP_SELECTION_LOCALIZATION_GUIDE.md` (Complete guide)
- `QUICK_MAP_WAYPOINT_REFERENCE.md` (This file)

---

## 🔍 Debugging Commands

```bash
# Check available maps
ros2 service call /list_available_maps std_srvs/srv/Trigger
ros2 topic echo /available_maps_list --once

# Request waypoints
ros2 topic pub /request_map_waypoints std_msgs/msg/String "data: 'test'" --once
ros2 topic echo /map_waypoints --once

# Check selected map
ros2 topic echo /selected_map_for_localization --once

# Verify services exist
ros2 service list | grep -E "list_maps|localization"
ros2 topic list | grep -E "map|waypoint"
```

---

## ✅ Success Checklist

- [ ] Robot server launched
- [ ] Web interface connected to ROS
- [ ] Maps visible in dropdown (count matches saved maps)
- [ ] Can select a map
- [ ] "Load Waypoints" shows waypoint list
- [ ] "Start Localization" launches without errors
- [ ] `ros2 node list` shows `/amcl` and `/map_server`
- [ ] Robot is localized on map (check RViz)

---

## 🎓 Key Concepts

### Map Database (`map_database.json`)
```json
{
  "maps": [
    {
      "name": "test",
      "path": "/path/to/test",
      "yaml_file": "test.yaml",
      "waypoints_file": "waypoints.json"
    }
  ]
}
```

### Waypoints File (`waypoints.json`)
```json
{
  "map_name": "test",
  "waypoints": [
    {
      "name": "Home",
      "x": 0.0,
      "y": 0.0,
      "yaw": 0.0
    }
  ]
}
```

---

## 🚦 Workflow

1. **Save Map** (during SLAM) → Adds to database
2. **Add Waypoints** (during/after mapping) → Saves with map
3. **Select Map** (from dropdown) → Frontend loads details
4. **Load Waypoints** (optional) → Display in UI
5. **Start Localization** → AMCL uses selected map
6. **Navigate to Waypoints** → Future Nav2 integration

---

## 💡 Pro Tips

- Use descriptive map names instead of timestamps
- Add waypoints immediately after mapping
- Test localization with each new map
- Keep waypoints organized (charging, delivery, patrol)
- Refresh maps list if new map doesn't appear

---

**Ready to Use! 🎉**

For detailed information, see `MAP_SELECTION_LOCALIZATION_GUIDE.md`
