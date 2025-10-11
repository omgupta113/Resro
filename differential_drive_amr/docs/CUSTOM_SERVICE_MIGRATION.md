# Custom Service Interface Migration

## Overview

The map saver service has been refactored to use **custom ROS2 service definitions** instead of separate topics for passing map names and waypoints. This eliminates race conditions, removes the need for timeouts, and provides a cleaner, more maintainable architecture.

---

## What Changed

### Before (Topic-Based Approach)

**Problems:**
- ❌ Race conditions between topic publications and service calls
- ❌ Required setTimeout delays (200-300ms) to ensure data arrives
- ❌ Data stored in class variables that persist between calls
- ❌ No way to pass parameters directly in service calls
- ❌ Harder to debug and maintain

**Flow:**
```
1. Publish map name to /set_map_name topic
2. Publish waypoints to /set_waypoints_data topic
3. Wait 200-300ms (timeout)
4. Call /save_current_map service (Trigger - no parameters)
5. Service reads data from stored topic callbacks
```

### After (Custom Service Approach)

**Benefits:**
- ✅ No race conditions - all data sent atomically
- ✅ No timeouts needed
- ✅ No persistent state in service node
- ✅ Type-safe service request/response
- ✅ Better debugging and error handling
- ✅ Cleaner code architecture

**Flow:**
```
1. Call /save_map service with:
   - map_name (string)
   - waypoints_json (string)
2. Service processes request and returns:
   - success (bool)
   - message (string)
   - saved_map_name (string)
   - saved_map_path (string)
```

---

## New Custom Services

### 1. SaveMap.srv

**Location:** `srv/SaveMap.srv`

```
# Request
string map_name           # Custom name (empty string for auto-generated timestamp name)
string waypoints_json     # JSON string array of waypoints (empty string for default waypoint only)
---
# Response
bool success
string message
string saved_map_name     # Name of the saved map
string saved_map_path     # Full path to saved map directory
```

**Usage Example:**
```bash
ros2 service call /save_map diffdrive_description/srv/SaveMap \
  "{map_name: 'my_office', waypoints_json: '[{\"id\":\"home\",\"x\":0.0,\"y\":0.0}]'}"
```

### 2. GetMapWaypoints.srv

**Location:** `srv/GetMapWaypoints.srv`

```
# Request
string map_name           # Name of the map to get waypoints for
---
# Response
bool success
string message
string waypoints_json     # JSON string containing waypoints data
```

**Replaces:** Topic-based `/request_map_waypoints` → `/map_waypoints` flow

**Usage Example:**
```bash
ros2 service call /get_map_waypoints diffdrive_description/srv/GetMapWaypoints \
  "{map_name: 'my_office'}"
```

### 3. ListMaps.srv

**Location:** `srv/ListMaps.srv`

```
# Request
# (empty - no request data needed)
---
# Response
bool success
string message
string maps_json          # JSON string containing maps database
```

**Replaces:** `/list_available_maps` (Trigger) + `/available_maps_list` topic

**Usage Example:**
```bash
ros2 service call /list_maps diffdrive_description/srv/ListMaps
```

---

## Files Modified

### 1. `srv/` (NEW Directory)
- `SaveMap.srv` - Map saving with parameters
- `GetMapWaypoints.srv` - Waypoint retrieval
- `ListMaps.srv` - Map listing

### 2. `CMakeLists.txt`
Added:
```cmake
find_package(rosidl_default_generators REQUIRED)

rosidl_generate_interfaces(${PROJECT_NAME}
  "srv/SaveMap.srv"
  "srv/GetMapWaypoints.srv"
  "srv/ListMaps.srv"
)

ament_export_dependencies(rosidl_default_runtime)
```

### 3. `package.xml`
Added:
```xml
<build_depend>rosidl_default_generators</build_depend>
<exec_depend>rosidl_default_runtime</exec_depend>
<member_of_group>rosidl_interface_packages</member_of_group>
```

### 4. `scripts/map_saver_service.py`
**Complete rewrite:**
- Removed topic subscribers (`/set_map_name`, `/set_waypoints_data`, `/request_map_waypoints`)
- Removed topic publishers (`/available_maps_list`, `/map_waypoints`)
- Removed persistent state variables (`custom_map_name`, `waypoints_json`)
- Services now use custom interfaces:
  - `/save_map` (SaveMap.srv)
  - `/get_map_waypoints` (GetMapWaypoints.srv)
  - `/list_maps` (ListMaps.srv)

**Key Changes:**
```python
# OLD
from std_srvs.srv import Trigger
from std_msgs.msg import String

# NEW
from diffdrive_description.srv import SaveMap, GetMapWaypoints, ListMaps

# OLD - topics for input
self.name_subscriber = self.create_subscription(String, '/set_map_name', ...)
self.waypoints_subscriber = self.create_subscription(String, '/set_waypoints_data', ...)

# NEW - parameters in service request
def save_map_callback(self, request, response):
    map_name = request.map_name  # Direct access!
    waypoints_json = request.waypoints_json  # Direct access!
```

### 5. `web_interface/control.js`
**Updated Functions:**

#### `confirmSaveMap()`
```javascript
// OLD - Topic-based
setNameTopic.publish({data: customName});
sendWaypointsToBackend();
setTimeout(() => saveMapNow(), 300);  // Race condition!

// NEW - Service-based
var request = new ROSLIB.ServiceRequest({
    map_name: customName || '',
    waypoints_json: JSON.stringify(currentWaypoints)
});
saveMapService.callService(request, callback);  // Atomic!
```

#### `loadAvailableMaps()`
```javascript
// OLD - Service + Topic
listMapsService.callService(...);  // Trigger service
mapsListTopic.subscribe(...);      // Wait for topic

// NEW - Service only
listMapsService.callService(request, function(result) {
    var database = JSON.parse(result.maps_json);  // Direct!
});
```

#### `loadSelectedMapWaypoints()`
```javascript
// OLD - Topic-based with timeout
requestTopic.publish({data: mapName});
setTimeout(() => {
    waypointsTopic.subscribe(...);
}, 500);  // Race condition!

// NEW - Service-based
getWaypointsService.callService({map_name: mapName}, function(result) {
    var waypoints = JSON.parse(result.waypoints_json);  // Direct!
});
```

#### Removed Functions:
- `sendWaypointsToBackend()` - No longer needed!

---

## Migration Checklist

- [x] Create `srv/` directory and service definitions
- [x] Update `CMakeLists.txt` to build custom services
- [x] Update `package.xml` with required dependencies
- [x] Rewrite `map_saver_service.py` to use custom services
- [x] Update `control.js` to call new service interfaces
- [x] Build package and verify service generation
- [x] Test all three services

---

## Building the Package

```bash
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description --symlink-install
source install/setup.bash
```

---

## Testing the Services

### 1. Check Services Are Available
```bash
ros2 service list | grep -E "(save_map|get_map_waypoints|list_maps)"
```

Expected output:
```
/save_map
/get_map_waypoints
/list_maps
```

### 2. Test ListMaps
```bash
ros2 service call /list_maps diffdrive_description/srv/ListMaps
```

### 3. Test SaveMap
```bash
ros2 service call /save_map diffdrive_description/srv/SaveMap \
  "{map_name: 'test_map', waypoints_json: ''}"
```

### 4. Test GetMapWaypoints
```bash
ros2 service call /get_map_waypoints diffdrive_description/srv/GetMapWaypoints \
  "{map_name: 'test_map'}"
```

### 5. View Service Interfaces
```bash
ros2 interface show diffdrive_description/srv/SaveMap
ros2 interface show diffdrive_description/srv/GetMapWaypoints
ros2 interface show diffdrive_description/srv/ListMaps
```

---

## Backward Compatibility

**⚠️ BREAKING CHANGES:**

The following topics and services no longer exist:
- ❌ `/set_map_name` (topic)
- ❌ `/set_waypoints_data` (topic)
- ❌ `/request_map_waypoints` (topic)
- ❌ `/map_waypoints` (topic)
- ❌ `/available_maps_list` (topic)
- ❌ `/save_current_map` (service)
- ❌ `/list_available_maps` (service)

New services:
- ✅ `/save_map` (SaveMap.srv)
- ✅ `/get_map_waypoints` (GetMapWaypoints.srv)
- ✅ `/list_maps` (ListMaps.srv)

**Migration Required:**
- Update any external scripts or tools that use the old interfaces
- Update web interface (already done in this migration)

---

## Architecture Comparison

### Before (Topic-Based)
```
Web Interface
    ↓ publish /set_map_name
    ↓ publish /set_waypoints_data
    ↓ wait 300ms
    ↓ call /save_current_map (Trigger)
Map Saver Service
    ↓ read stored topic data
    ↓ save map
    ↓ return success (no details)
```

### After (Service-Based)
```
Web Interface
    ↓ call /save_map (SaveMap)
    ↓   with: {map_name, waypoints_json}
Map Saver Service
    ↓ process request atomically
    ↓ save map
    ↓ return: {success, message, saved_map_name, saved_map_path}
```

---

## Benefits Summary

1. **No Race Conditions** - All data sent in single atomic service call
2. **No Timeouts** - No need to wait for topic propagation
3. **Better Error Handling** - Service response includes detailed error messages
4. **Type Safety** - ROS2 validates service request/response types
5. **Cleaner Code** - Removed ~100 lines of topic handling code
6. **Better Debugging** - Single service call is easier to trace
7. **More Maintainable** - Less complex state management
8. **Better Performance** - No unnecessary delays
9. **Atomic Operations** - Map save happens in one transaction
10. **Richer Responses** - Service returns saved map path and name

---

## Future Enhancements

Potential improvements now that we have custom services:

1. **Add map metadata to SaveMap request:**
   - Resolution preferences
   - Map description/notes
   - Tags/categories

2. **Add filtering to ListMaps:**
   - Filter by date range
   - Search by name
   - Sort options

3. **Add validation to services:**
   - Validate waypoint JSON schema
   - Check for duplicate map names
   - Validate map name format

4. **Add batch operations:**
   - Save multiple maps
   - Bulk waypoint operations
   - Export/import maps

---

## Troubleshooting

### Service Not Found
```bash
# Rebuild package
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
```

### Import Error in Python
```python
# Make sure package is built and sourced
from diffdrive_description.srv import SaveMap, GetMapWaypoints, ListMaps
```

### ROSBridge Not Recognizing Service Type
```bash
# Restart rosbridge after building
ros2 launch rosbridge_server rosbridge_websocket_launch.xml
```

### Web Interface Service Call Fails
Check browser console (F12) for errors. Make sure service type strings match:
```javascript
serviceType: 'diffdrive_description/srv/SaveMap'  // Correct
serviceType: 'SaveMap'  // Wrong
```

---

## References

- [ROS2 Custom Interfaces Tutorial](https://docs.ros.org/en/humble/Tutorials/Beginner-Client-Libraries/Custom-ROS2-Interfaces.html)
- [roslib.js Service Documentation](http://robotwebtools.org/jsdoc/roslibjs/current/Service.html)
- [ROS2 Service Concepts](https://docs.ros.org/en/humble/Concepts/Basic/About-Services.html)

---

**Migration completed successfully!** ✅

All services are now using custom interfaces with atomic request/response patterns.
