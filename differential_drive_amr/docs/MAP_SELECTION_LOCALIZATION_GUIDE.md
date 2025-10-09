# 🗺️ Map Selection & Waypoint Loading for Localization

## Overview

This feature allows you to:
1. **Select saved maps** from a dropdown in the web interface
2. **Load waypoints** associated with that map
3. **Start localization** with the selected map
4. **Navigate to loaded waypoints**

---

## 🎯 **Implementation Methods**

### **Method Implemented: Hybrid Topic + Service Approach**

This implementation combines:
- **ROS Services** - For requesting lists of maps
- **ROS Topics** - For real-time data transfer (map lists, waypoints, selections)
- **Web UI Dropdown** - User-friendly map selection

### **Architecture**

```
┌─────────────────────┐
│   Web Interface     │
│                     │
│  [Map Dropdown ▼]   │  1. User selects map
│  [Load Waypoints]   │  2. Clicks "Load Waypoints"
│  [Start Local.]     │  3. Clicks "Start Localization"
└──────────┬──────────┘
           │
           ▼ ROS Topics & Services
┌──────────────────────────────────────┐
│   Backend Services                   │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  map_saver_service.py          │  │
│  │  - /list_available_maps        │  │
│  │  - /available_maps_list        │  │
│  │  - /request_map_waypoints      │  │
│  │  - /map_waypoints              │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  robot_control_manager.py      │  │
│  │  - /selected_map_for_local.    │  │
│  │  - /start_localization         │  │
│  └────────────────────────────────┘  │
└──────────┬───────────────────────────┘
           │
           ▼ Launches with map parameter
┌──────────────────────────────────┐
│  localization_nav.launch.py      │
│  map:=/path/to/map.yaml          │
└──────────────────────────────────┘
```

---

## 📋 **Backend Services**

### 1. **Map Listing Service**

**Service:** `/list_available_maps`
- **Type:** `std_srvs/srv/Trigger`
- **Function:** Reads map_database.json and publishes list

**Topic:** `/available_maps_list`
- **Type:** `std_msgs/msg/String`
- **Data:** JSON string containing all maps

**Example:**
```bash
ros2 service call /list_available_maps std_srvs/srv/Trigger
ros2 topic echo /available_maps_list
```

### 2. **Waypoint Loading**

**Topic (Subscribe):** `/request_map_waypoints`
- **Type:** `std_msgs/msg/String`
- **Data:** Map name

**Topic (Publish):** `/map_waypoints`
- **Type:** `std_msgs/msg/String`
- **Data:** JSON string with waypoints

**Example:**
```bash
ros2 topic pub /request_map_waypoints std_msgs/msg/String "data: 'test'" --once
ros2 topic echo /map_waypoints
```

### 3. **Map Selection for Localization**

**Topic:** `/selected_map_for_localization`
- **Type:** `std_msgs/msg/String`
- **Data:** Full path to map YAML file

**Service:** `/start_localization`
- **Type:** `std_srvs/srv/Trigger`
- **Function:** Starts localization with selected map

**Example:**
```bash
# Publish selected map
ros2 topic pub /selected_map_for_localization std_msgs/msg/String \
  "data: '/path/to/map.yaml'" --once

# Start localization
ros2 service call /start_localization std_srvs/srv/Trigger
```

---

## 🌐 **Frontend Components**

### 1. **Map Selector Dropdown**

Located in Localization control card:
```html
<select id="map-selector">
  <option value="">-- Choose a map --</option>
  <option value="test">test (2025-10-09)</option>
  <option value="418">418 (2025-10-09)</option>
</select>
```

### 2. **Action Buttons**

- **🔄 Refresh Maps** - Reload maps from database
- **📍 Load Waypoints** - Load waypoints for selected map
- **Start Localization** - Start localization with selected map

### 3. **JavaScript Functions**

```javascript
loadAvailableMaps()              // Call /list_available_maps service
loadSelectedMapWaypoints()        // Request waypoints for selected map
startLocalizationWithMap()        // Publish map selection & start localization
displayLoadedWaypoints()          // Show waypoints in UI
navigateToLoadedWaypoint(index)   // Navigate to specific waypoint
```

---

## 🚀 **Usage Guide**

### **Step-by-Step Process**

#### 1. **Launch Robot Server**

```bash
cd ~/robit/robit_ws
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py
```

#### 2. **Open Web Interface**

```
http://<ROBOT_IP>:8080
```

#### 3. **Connect to ROS**

- Click "Connect" button
- Maps will auto-load

#### 4. **Select Map**

- Open "Localization" section
- Choose map from dropdown
- Maps are listed with creation date

#### 5. **Load Waypoints (Optional)**

- Click "📍 Load Waypoints"
- Waypoints display in list below map visualization
- Shows: name, coordinates, description

#### 6. **Start Localization**

- Click "Start Localization"
- Backend receives map path
- Launches localization_nav.launch.py with `map:=` parameter
- AMCL localizes robot on selected map

#### 7. **Navigate to Waypoints**

- Click "Go" button next to any waypoint
- Robot navigates to that position

---

## 📊 **Data Flow**

### Complete Sequence Diagram

```
User                   Frontend                 Backend                   ROS Launch
 │                         │                        │                         │
 │─────Connect ROS─────────▶│                        │                         │
 │                         │──Call /list_maps──────▶│                         │
 │                         │                        │──Read map_database.json │
 │                         │◀──Publish maps list────│                         │
 │                         │ (/available_maps_list) │                         │
 │                         │                        │                         │
 │◀──Dropdown populated────│                        │                         │
 │                         │                        │                         │
 │──Select map "test"──────▶│                        │                         │
 │──Click Load Waypoints───▶│                        │                         │
 │                         │──Pub /request_waypts───▶│                         │
 │                         │                        │──Read waypoints.json────│
 │                         │◀──Pub /map_waypoints───│                         │
 │                         │                        │                         │
 │◀──Waypoints displayed───│                        │                         │
 │                         │                        │                         │
 │──Click Start Local.─────▶│                        │                         │
 │                         │──Pub /selected_map─────▶│                         │
 │                         │                        │──Store map_path─────────│
 │                         │──Call /start_local─────▶│                         │
 │                         │                        │─Launch w/ map param─────▶│
 │                         │                        │                         │──Start AMCL
 │                         │◀──Success response─────│                         │──Start map_server
 │◀──Localization started──│                        │                         │
```

---

## 🧪 **Testing**

### Test 1: Map Loading

```bash
# Terminal 1: Launch server
ros2 launch diffdrive_description robot_server.launch.py

# Terminal 2: Test service
ros2 service call /list_available_maps std_srvs/srv/Trigger

# Expected output:
# success: true
# message: "Found X maps. Published to /available_maps_list"

# Terminal 3: Check topic
ros2 topic echo /available_maps_list --once
```

**Expected:** JSON with all saved maps

### Test 2: Waypoint Loading

```bash
# Publish map name
ros2 topic pub /request_map_waypoints std_msgs/msg/String "data: 'test'" --once

# Check waypoints
ros2 topic echo /map_waypoints --once
```

**Expected:** JSON with waypoints from test map

### Test 3: Map Selection

```bash
# Select map
ros2 topic pub /selected_map_for_localization std_msgs/msg/String \
  "data: '/home/user/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/test/test.yaml'" --once

# Check if stored
ros2 node info /robot_control_manager
```

**Expected:** Log shows "Map selected for localization"

### Test 4: Start Localization with Map

```bash
# After selecting map
ros2 service call /start_localization std_srvs/srv/Trigger
```

**Expected:**
- Localization starts with selected map
- `ros2 node list` shows `/map_server` and `/amcl`
- Map is loaded correctly

---

## 🔧 **Configuration**

### Backend Configuration

**Files Modified:**
- `scripts/map_saver_service.py`
  - Added `/list_available_maps` service
  - Added `/available_maps_list` publisher
  - Added `/request_map_waypoints` subscriber
  - Added `/map_waypoints` publisher

- `scripts/robot_control_manager.py`
  - Added `/selected_map_for_localization` subscriber
  - Modified `/start_localization` to require map
  - Added `start_process_with_args()` method

### Frontend Configuration

**Files Modified:**
- `web_interface/index.html`
  - Added map selector dropdown
  - Added "Refresh Maps" button
  - Added "Load Waypoints" button
  - Modified "Start" button to `startLocalizationWithMap()`

- `web_interface/control.js`
  - Added `loadAvailableMaps()` function
  - Added `loadSelectedMapWaypoints()` function
  - Added `startLocalizationWithMap()` function
  - Added `displayLoadedWaypoints()` function
  - Auto-load maps on connect

---

## 📂 **File Structure**

```
differential_drive_amr/
├── maps/
│   ├── map_database.json           # Master index of all maps
│   ├── test/
│   │   ├── test.yaml               # Map metadata
│   │   ├── test.pgm                # Map image
│   │   └── waypoints.json          # Waypoints for this map
│   └── 418/
│       ├── 418.yaml
│       ├── 418.pgm
│       └── waypoints.json
├── scripts/
│   ├── map_saver_service.py        # Map & waypoint services
│   └── robot_control_manager.py    # Subsystem control with map selection
└── web_interface/
    ├── index.html                   # UI with map selector
    └── control.js                   # Map loading & selection logic
```

---

## 🐛 **Troubleshooting**

### Issue 1: Dropdown Empty

**Symptoms:** Map dropdown shows "-- Choose a map --" only

**Solutions:**
```bash
# Check if maps exist
ls ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/

# Check database
cat ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/map_database.json

# Check service
ros2 service call /list_available_maps std_srvs/srv/Trigger

# Check topic
ros2 topic echo /available_maps_list --once

# Browser console (F12)
console.log(availableMaps)
```

### Issue 2: Waypoints Not Loading

**Symptoms:** Click "Load Waypoints" but nothing happens

**Solutions:**
```bash
# Check if map is selected
# In browser console:
document.getElementById('map-selector').value

# Check waypoints file exists
ls ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/test/waypoints.json

# Check topic
ros2 topic echo /map_waypoints

# Check logs
# Look for "Published X waypoints for map"
```

### Issue 3: Localization Fails to Start

**Symptoms:** Click "Start Localization" shows error "No map selected"

**Solutions:**
```bash
# Check if map was sent
ros2 topic echo /selected_map_for_localization --once

# Check robot_control_manager logs
# Should see: "Map selected for localization: /path/to/map.yaml"

# Verify map path is correct
ls <map_path_from_dropdown>

# Check if localization launch file exists
ls ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/launch/localization_nav.launch.py
```

### Issue 4: Auto-load Doesn't Work

**Symptoms:** Maps don't load automatically on connect

**Solutions:**
- Hard refresh browser (Ctrl+Shift+R)
- Check browser console for errors
- Manually click "🔄 Refresh Maps"
- Verify `connectROS()` function was modified correctly

---

## 💡 **Alternative Methods** (Not Implemented)

### Method 2: Custom Service Message

Create custom service with map parameter:

```bash
# Create custom .srv file
ros2 interface show diffdrive_description/srv/StartLocalizationWithMap
# string map_path
# ---
# bool success
# string message
```

**Pros:** Cleaner, single service call
**Cons:** Requires custom message definition, recompile

### Method 3: ROS Parameters

Store selected map in ROS parameter:

```bash
ros2 param set /robot_control_manager selected_map "/path/to/map.yaml"
ros2 service call /start_localization std_srvs/srv/Trigger
```

**Pros:** Standard ROS approach
**Cons:** Requires parameter server, more complexity

### Method 4: File-based Selection

Write selected map to file, backend reads it:

```bash
echo "/path/to/map.yaml" > /tmp/selected_map.txt
```

**Pros:** Simple, no ROS messages needed
**Cons:** Not real-time, file I/O overhead

---

## 🎯 **Best Practices**

### 1. Always Select Map Before Localization
```javascript
// Good
selectMap("test");
setTimeout(() => startLocalization(), 200);

// Bad
startLocalization(); // Will fail!
```

### 2. Load Waypoints After Map Selection
```javascript
// Good workflow
loadAvailableMaps() → User selects → loadWaypoints() → startLocalization()
```

### 3. Check Map Exists
```javascript
if (!selectedMapPath || selectedMapPath === "") {
    alert("Please select a map first!");
    return;
}
```

### 4. Handle Errors Gracefully
```javascript
try {
    var data = JSON.parse(message.data);
} catch (e) {
    console.error("Failed to parse:", e);
    addLog("❌ Invalid data received");
}
```

---

## 📚 **API Reference**

### Backend Services

| Service/Topic | Type | Direction | Description |
|--------------|------|-----------|-------------|
| `/list_available_maps` | Service | Call | Request list of maps |
| `/available_maps_list` | Topic | Subscribe | Receive maps JSON |
| `/request_map_waypoints` | Topic | Publish | Request waypoints for map |
| `/map_waypoints` | Topic | Subscribe | Receive waypoints JSON |
| `/selected_map_for_localization` | Topic | Publish | Send selected map path |
| `/start_localization` | Service | Call | Start localization with map |

### Frontend Functions

| Function | Parameters | Description |
|----------|-----------|-------------|
| `loadAvailableMaps()` | none | Load maps from database |
| `loadSelectedMapWaypoints()` | none | Load waypoints for selected map |
| `startLocalizationWithMap()` | none | Start localization with selected map |
| `displayLoadedWaypoints()` | none | Show waypoints in UI |
| `navigateToLoadedWaypoint(index)` | index: number | Navigate to waypoint |

---

## ✅ **Success Criteria**

- [x] Backend lists available maps from database
- [x] Backend loads waypoints for specific map
- [x] Frontend displays maps in dropdown
- [x] Frontend loads waypoints on button click
- [x] Frontend sends selected map to backend
- [x] Backend starts localization with selected map
- [x] Waypoints display in UI
- [x] Auto-load maps on connection
- [x] Error handling for missing maps/waypoints
- [x] Logging and debug messages

---

## 🚀 **Future Enhancements**

- [ ] Map preview thumbnail
- [ ] Filter maps by date/name
- [ ] Edit waypoints from UI
- [ ] Delete maps from UI
- [ ] Multi-map support (map switching)
- [ ] Waypoint categories (charging, delivery, patrol)
- [ ] Set initial pose from waypoint
- [ ] Path planning between waypoints
- [ ] Save robot's current position as waypoint

---

## 📞 **Quick Reference**

```bash
# Build and launch
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py

# Test services
ros2 service call /list_available_maps std_srvs/srv/Trigger
ros2 topic pub /request_map_waypoints std_msgs/msg/String "data: 'test'" --once
ros2 topic pub /selected_map_for_localization std_msgs/msg/String "data: '/path/to/map.yaml'" --once
ros2 service call /start_localization std_srvs/srv/Trigger

# Debug
ros2 node info /map_saver_service
ros2 node info /robot_control_manager
ros2 topic list | grep -E "map|waypoint"
```

---

**Implementation Complete! 🎉**

You can now select maps and load waypoints from the web interface before starting localization.
