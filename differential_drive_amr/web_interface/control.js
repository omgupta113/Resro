// ROS connection
let ros = null;
let statusSubscriber = null;

// Service clients
let serviceClients = {
    hardware: { start: null, stop: null },
    slam: { start: null, stop: null },
    localization: { start: null, stop: null },
    navigation: { start: null, stop: null }
};

// Map visualization
let mapViewer = null;
let gridClient = null;
let robotMarker = null;
let scanClient = null;
let showScan = true;
let mapCanvas = null;
let mapContext = null;
let mapData = null;
let robotPose = null;

// Map saving and waypoints
let saveMapService = null;
let waypointMode = false;
let currentWaypoints = [];
let waypointClickHandler = null;

// Connect to ROS
function connectROS() {
    const url = document.getElementById('rosbridge-url').value;

    if (ros && ros.isConnected) {
        addLog('Already connected to ROS');
        return;
    }

    addLog('Connecting to ' + url);

    ros = new ROSLIB.Ros({
        url: url
    });

    ros.on('connection', function() {
        addLog('✅ Connected to ROS!');
        document.getElementById('connection-status').className = 'connection-status connected';
        document.getElementById('connection-status').innerHTML = '✅ Connected to Robot';

        initializeServices();
        subscribeToStatus();
        initializeMapViewer();
    });

    ros.on('error', function(error) {
        addLog('❌ Error: ' + error);
    });

    ros.on('close', function() {
        addLog('⚠️ Connection closed');
        document.getElementById('connection-status').className = 'connection-status disconnected';
        document.getElementById('connection-status').innerHTML = '❌ Disconnected from Robot';
    });
}

// Initialize service clients
function initializeServices() {
    const subsystems = ['hardware', 'slam', 'localization', 'navigation'];

    subsystems.forEach(function(subsystem) {
        serviceClients[subsystem].start = new ROSLIB.Service({
            ros: ros,
            name: '/start_' + subsystem,
            serviceType: 'std_srvs/srv/Trigger'
        });

        serviceClients[subsystem].stop = new ROSLIB.Service({
            ros: ros,
            name: '/stop_' + subsystem,
            serviceType: 'std_srvs/srv/Trigger'
        });
    });

    addLog('Services initialized');
}

// Subscribe to robot status
function subscribeToStatus() {
    statusSubscriber = new ROSLIB.Topic({
        ros: ros,
        name: '/robot_status',
        messageType: 'std_msgs/msg/String'
    });

    statusSubscriber.subscribe(function(message) {
        try {
            // Parse status string to object
            const statusStr = message.data.replace(/'/g, '"').replace(/True/g, 'true').replace(/False/g, 'false');
            const status = JSON.parse(statusStr);
            updateStatusIndicators(status);
        } catch (e) {
            console.error('Error parsing status:', e);
        }
    });
}

// Update status indicators
function updateStatusIndicators(status) {
    Object.keys(status).forEach(function(subsystem) {
        const indicator = document.getElementById(subsystem + '-status');
        if (indicator) {
            if (status[subsystem]) {
                indicator.className = 'status-indicator status-running';
            } else {
                indicator.className = 'status-indicator status-stopped';
            }
        }
    });
}

// Start subsystem
function startSubsystem(subsystem) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        return;
    }

    addLog('Starting ' + subsystem + '...');

    const request = new ROSLIB.ServiceRequest({});

    serviceClients[subsystem].start.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
        } else {
            addLog('❌ ' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
    });
}

// Stop subsystem
function stopSubsystem(subsystem) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        return;
    }

    addLog('Stopping ' + subsystem + '...');

    const request = new ROSLIB.ServiceRequest({});

    serviceClients[subsystem].stop.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
        } else {
            addLog('❌ ' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
    });
}

// Add log entry
function addLog(message) {
    const logDiv = document.getElementById('status-log');
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = document.createElement('p');
    logEntry.textContent = '[' + timestamp + '] ' + message;
    logDiv.appendChild(logEntry);
    logDiv.scrollTop = logDiv.scrollHeight;
}

// Initialize map viewer with pure Canvas API (no ROS2D dependency)
function initializeMapViewer() {
    if (!ros || !ros.isConnected) {
        addLog('❌ Cannot initialize map: Not connected to ROS');
        return;
    }

    addLog('📍 Initializing map viewer...');

    // Create canvas element
    var container = document.getElementById('map-viewer');
    mapCanvas = document.createElement('canvas');
    mapCanvas.width = container.offsetWidth;
    mapCanvas.height = 500;
    mapCanvas.style.width = '100%';
    mapCanvas.style.height = '500px';
    container.appendChild(mapCanvas);
    mapContext = mapCanvas.getContext('2d');

    addLog('✅ Map canvas created');

    // Subscribe to map topic
    var mapListener = new ROSLIB.Topic({
        ros: ros,
        name: '/map',
        messageType: 'nav_msgs/msg/OccupancyGrid'
    });

    mapListener.subscribe(function(message) {
        mapData = message;
        addLog('🗺️ Map received: ' + message.info.width + 'x' + message.info.height + ' (resolution: ' + message.info.resolution + 'm)');
        console.log('Map data:', message);
        drawMap();
    });

    addLog('📡 Subscribing to /map topic...');

    // Subscribe to robot pose from AMCL (localization mode)
    var amclPoseListener = new ROSLIB.Topic({
        ros: ros,
        name: '/amcl_pose',
        messageType: 'geometry_msgs/msg/PoseWithCovarianceStamped'
    });

    amclPoseListener.subscribe(function(message) {
        robotPose = message.pose.pose;
        console.log('AMCL Pose received:', robotPose);
        addLog('📍 Robot pose updated (AMCL)');
        drawMap();
    });

    // Subscribe to robot pose from SLAM (mapping mode)
    var slamPoseListener = new ROSLIB.Topic({
        ros: ros,
        name: '/pose',
        messageType: 'geometry_msgs/msg/PoseWithCovarianceStamped'
    });

    slamPoseListener.subscribe(function(message) {
        robotPose = message.pose.pose;
        console.log('SLAM Pose received:', robotPose);
        addLog('📍 Robot pose updated (SLAM)');
        drawMap();
    });

    // Use TF listener for robot pose (works for both SLAM and localization)
    try {
        var tfClient = new ROSLIB.TFClient({
            ros: ros,
            fixedFrame: 'map',
            angularThres: 0.01,
            transThres: 0.01,
            rate: 10.0
        });

        tfClient.subscribe('base_footprint', function(tf) {
            robotPose = {
                position: {
                    x: tf.translation.x,
                    y: tf.translation.y,
                    z: tf.translation.z
                },
                orientation: {
                    x: tf.rotation.x,
                    y: tf.rotation.y,
                    z: tf.rotation.z,
                    w: tf.rotation.w
                }
            };
            console.log('TF Pose received:', robotPose);
            addLog('🤖 Robot position: x=' + robotPose.position.x.toFixed(2) + ', y=' + robotPose.position.y.toFixed(2));
            drawMap();
        });

        addLog('🎯 Listening for robot pose via TF transforms...');
    } catch (error) {
        addLog('⚠️ TF listener error: ' + error.message);
        console.error('TF listener error:', error);
    }

    // Fallback: Subscribe directly to /tf topic
    var tfListener = new ROSLIB.Topic({
        ros: ros,
        name: '/tf',
        messageType: 'tf2_msgs/msg/TFMessage'
    });

    tfListener.subscribe(function(message) {
        // Look for map -> base_footprint transform
        for (var i = 0; i < message.transforms.length; i++) {
            var t = message.transforms[i];
            if (t.header.frame_id === 'map' && t.child_frame_id === 'base_footprint') {
                robotPose = {
                    position: {
                        x: t.transform.translation.x,
                        y: t.transform.translation.y,
                        z: t.transform.translation.z
                    },
                    orientation: {
                        x: t.transform.rotation.x,
                        y: t.transform.rotation.y,
                        z: t.transform.rotation.z,
                        w: t.transform.rotation.w
                    }
                };
                console.log('Direct TF received:', robotPose);
                drawMap();
                break;
            }
        }
    });

    addLog('✅ Map viewer initialized');
    addLog('📡 Subscribed to /tf topic for robot pose');
}

// Draw map and robot on canvas
function drawMap() {
    if (!mapData || !mapCanvas || !mapContext) {
        console.log('drawMap skipped - missing data:', {
            mapData: !!mapData,
            mapCanvas: !!mapCanvas,
            mapContext: !!mapContext
        });
        return;
    }

    var width = mapData.info.width;
    var height = mapData.info.height;
    var resolution = mapData.info.resolution;
    var origin = mapData.info.origin;

    console.log('Drawing map:', {
        width: width,
        height: height,
        resolution: resolution,
        origin: origin,
        robotPose: robotPose
    });

    // Create image data
    var imageData = mapContext.createImageData(width, height);

    // Convert occupancy grid to image
    // Occupancy grid is stored row-major, starting from (0,0) at bottom-left
    for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
            var gridIndex = (height - 1 - y) * width + x; // Flip Y-axis for proper orientation
            var value = mapData.data[gridIndex];
            var color;

            if (value === -1) {
                // Unknown
                color = 128;
            } else if (value === 0) {
                // Free space
                color = 255;
            } else {
                // Occupied
                color = 0;
            }

            var pixelIndex = (y * width + x) * 4;
            imageData.data[pixelIndex] = color;     // R
            imageData.data[pixelIndex + 1] = color; // G
            imageData.data[pixelIndex + 2] = color; // B
            imageData.data[pixelIndex + 3] = 255;   // A
        }
    }

    // Clear canvas
    mapContext.fillStyle = '#1a1a1a';
    mapContext.fillRect(0, 0, mapCanvas.width, mapCanvas.height);

    // Calculate scaling to fit canvas
    var scaleX = mapCanvas.width / width;
    var scaleY = mapCanvas.height / height;
    var scale = Math.min(scaleX, scaleY);

    // Center the map
    var offsetX = (mapCanvas.width - width * scale) / 2;
    var offsetY = (mapCanvas.height - height * scale) / 2;

    // Draw map
    var tempCanvas = document.createElement('canvas');
    tempCanvas.width = width;
    tempCanvas.height = height;
    var tempContext = tempCanvas.getContext('2d');
    tempContext.putImageData(imageData, 0, 0);

    mapContext.save();
    mapContext.translate(offsetX, offsetY);
    mapContext.scale(scale, scale);
    mapContext.drawImage(tempCanvas, 0, 0);
    mapContext.restore();

    // Draw robot if we have pose
    if (robotPose) {
        console.log('Drawing robot with pose:', robotPose);
        drawRobot(robotPose, origin, resolution, scale, offsetX, offsetY, width, height);
    } else {
        console.log('No robot pose available yet');
    }
}

// Draw robot on map
function drawRobot(pose, origin, resolution, scale, offsetX, offsetY, width, height) {
    console.log('drawRobot called with:', {
        pose: pose,
        origin: origin,
        resolution: resolution,
        scale: scale,
        offsetX: offsetX,
        offsetY: offsetY,
        mapWidth: width,
        mapHeight: height
    });

    // Convert world coordinates (meters) to map grid coordinates (pixels)
    var mapX = (pose.position.x - origin.position.x) / resolution;
    var mapY = (pose.position.y - origin.position.y) / resolution;

    console.log('Map grid coordinates:', { mapX: mapX, mapY: mapY });

    // Convert map coordinates to canvas coordinates
    // Note: Canvas Y increases downward, but map Y increases upward
    var canvasX = mapX * scale + offsetX;
    var canvasY = (height - mapY) * scale + offsetY;

    console.log('Canvas coordinates:', {
        canvasX: canvasX,
        canvasY: canvasY,
        canvasWidth: mapCanvas.width,
        canvasHeight: mapCanvas.height
    });

    // Get yaw from quaternion (rotation around Z-axis in ROS)
    var q = pose.orientation;
    var yaw = Math.atan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y * q.y + q.z * q.z));

    console.log('Robot yaw:', yaw, 'degrees:', yaw * 180 / Math.PI);

    // Draw robot as triangle pointing in direction of travel
    mapContext.save();
    mapContext.translate(canvasX, canvasY);

    // Rotate for yaw (negate because canvas Y is flipped)
    mapContext.rotate(-yaw);

    var size = 20; // Triangle size for visibility
    mapContext.fillStyle = '#ff0000';
    mapContext.beginPath();
    mapContext.moveTo(size, 0);           // Point forward
    mapContext.lineTo(-size/2, -size/2);  // Back-left
    mapContext.lineTo(-size/2, size/2);   // Back-right
    mapContext.closePath();
    mapContext.fill();

    // Draw white outline for better visibility
    mapContext.strokeStyle = '#ffffff';
    mapContext.lineWidth = 3;
    mapContext.stroke();

    // Draw direction indicator (small line)
    mapContext.beginPath();
    mapContext.moveTo(0, 0);
    mapContext.lineTo(size + 5, 0);
    mapContext.strokeStyle = '#00ff00';
    mapContext.lineWidth = 2;
    mapContext.stroke();

    mapContext.restore();

    // Draw robot pose text overlay
    mapContext.save();
    mapContext.fillStyle = '#00ff00';
    mapContext.font = 'bold 14px monospace';
    mapContext.shadowColor = 'black';
    mapContext.shadowBlur = 4;
    mapContext.fillText('Robot Pose:', 10, 20);
    mapContext.fillText('X: ' + pose.position.x.toFixed(2) + ' m', 10, 40);
    mapContext.fillText('Y: ' + pose.position.y.toFixed(2) + ' m', 10, 60);
    mapContext.fillText('Yaw: ' + (yaw * 180 / Math.PI).toFixed(1) + '°', 10, 80);
    mapContext.restore();

    console.log('✅ Robot drawn successfully at canvas(' + canvasX.toFixed(1) + ', ' + canvasY.toFixed(1) + ')');
}

// Reset map view to default
function resetMapView() {
    if (mapData) {
        drawMap();
        addLog('🔄 Map view reset');
    }
}

// Toggle laser scan overlay
function toggleScanOverlay() {
    showScan = !showScan;
    addLog(showScan ? '✅ Laser scan overlay enabled' : '🔴 Laser scan overlay disabled');
    // TODO: Implement laser scan drawing if needed
}

// Auto-connect on page load (optional)
// window.onload = function() {
//     setTimeout(connectROS, 1000);
// };

// ============================================
// MAP SAVING FUNCTIONALITY
// ============================================

function showSaveMapDialog() {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        alert('Please connect to ROS first');
        return;
    }

    if (!mapData) {
        addLog('❌ No map data available');
        alert('No map available. Start SLAM or localization first.');
        return;
    }

    // Show the save map form
    document.getElementById('save-map-form').style.display = 'block';
    document.getElementById('map-name-input').value = '';
    document.getElementById('map-name-input').focus();
}

function cancelSaveMap() {
    document.getElementById('save-map-form').style.display = 'none';
    document.getElementById('map-name-input').value = '';
}

function confirmSaveMap() {
    var customName = document.getElementById('map-name-input').value.trim();

    // Create service client if not exists
    if (!saveMapService) {
        saveMapService = new ROSLIB.Service({
            ros: ros,
            name: '/save_current_map',
            serviceType: 'std_srvs/srv/Trigger'
        });
    }

    // If custom name provided, publish it first
    if (customName) {
        var setNameTopic = new ROSLIB.Topic({
            ros: ros,
            name: '/set_map_name',
            messageType: 'std_msgs/msg/String'
        });

        var nameMsg = new ROSLIB.Message({
            data: customName
        });

        setNameTopic.publish(nameMsg);
        addLog('📝 Setting map name to: ' + customName);

        // Send waypoints to backend before saving
        sendWaypointsToBackend();

        // Wait a bit for messages to be received
        setTimeout(function() {
            saveMapNow();
        }, 300);
    } else {
        // Save with auto-generated timestamp name
        addLog('💾 Saving map with auto-generated name...');

        // Send waypoints to backend before saving
        sendWaypointsToBackend();

        // Wait a bit for message to be received
        setTimeout(function() {
            saveMapNow();
        }, 200);
    }

    // Hide form
    document.getElementById('save-map-form').style.display = 'none';
    document.getElementById('map-name-input').value = '';
}

function saveMapNow() {
    var request = new ROSLIB.ServiceRequest({});

    saveMapService.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
            alert('Map saved successfully!\n' + result.message);
        } else {
            addLog('❌ ' + result.message);
            alert('Failed to save map:\n' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
        alert('Failed to call map save service:\n' + error);
    });
}

// ============================================
// WAYPOINT MANAGEMENT FUNCTIONALITY
// ============================================

function toggleWaypointMode() {
    waypointMode = !waypointMode;
    var btn = document.getElementById('waypoint-mode-btn');

    if (waypointMode) {
        btn.style.background = '#ff9800';
        btn.textContent = '🎯 Click on Map to Set Location';
        addLog('📌 Waypoint mode enabled - Click on map to select location');

        // Add click listener to map canvas
        if (mapCanvas) {
            waypointClickHandler = function(event) {
                handleMapClick(event);
            };
            mapCanvas.addEventListener('click', waypointClickHandler);
            mapCanvas.style.cursor = 'crosshair';
        }
    } else {
        btn.style.background = '#28a745';
        btn.textContent = '📌 Add Waypoint (Click on Map)';
        addLog('Waypoint mode disabled');

        // Remove click listener
        if (mapCanvas && waypointClickHandler) {
            mapCanvas.removeEventListener('click', waypointClickHandler);
            mapCanvas.style.cursor = 'default';
        }

        // Hide form
        document.getElementById('waypoint-form').style.display = 'none';
    }
}

function handleMapClick(event) {
    if (!waypointMode || !mapData) return;

    var rect = mapCanvas.getBoundingClientRect();
    var canvasX = event.clientX - rect.left;
    var canvasY = event.clientY - rect.top;

    // Convert canvas coordinates back to world coordinates
    var width = mapData.info.width;
    var height = mapData.info.height;
    var resolution = mapData.info.resolution;
    var origin = mapData.info.origin;

    var scaleX = mapCanvas.width / width;
    var scaleY = mapCanvas.height / height;
    var scale = Math.min(scaleX, scaleY);

    var offsetX = (mapCanvas.width - width * scale) / 2;
    var offsetY = (mapCanvas.height - height * scale) / 2;

    // Reverse the transformation
    var mapPixelX = (canvasX - offsetX) / scale;
    var mapPixelY = height - (canvasY - offsetY) / scale;

    // Convert to world coordinates
    var worldX = mapPixelX * resolution + origin.position.x;
    var worldY = mapPixelY * resolution + origin.position.y;

    console.log('Clicked world coordinates:', worldX, worldY);

    // Show form with coordinates
    document.getElementById('waypoint-form').style.display = 'block';
    document.getElementById('waypoint-x').value = worldX.toFixed(3);
    document.getElementById('waypoint-y').value = worldY.toFixed(3);
    document.getElementById('waypoint-name').focus();

    addLog('📍 Location selected: X=' + worldX.toFixed(2) + ', Y=' + worldY.toFixed(2));
}

function saveWaypoint() {
    var name = document.getElementById('waypoint-name').value.trim();
    var desc = document.getElementById('waypoint-desc').value.trim();
    var x = parseFloat(document.getElementById('waypoint-x').value);
    var y = parseFloat(document.getElementById('waypoint-y').value);
    var yaw = parseFloat(document.getElementById('waypoint-yaw').value) || 0.0;

    if (!name) {
        alert('Please enter a waypoint name');
        return;
    }

    if (isNaN(x) || isNaN(y)) {
        alert('Invalid coordinates. Please click on the map first.');
        return;
    }

    var waypoint = {
        id: name.toLowerCase().replace(/\s+/g, '_'),
        name: name,
        x: x,
        y: y,
        z: 0.0,
        yaw: yaw,
        description: desc || '',
        type: 'user',
        created_date: new Date().toISOString()
    };

    currentWaypoints.push(waypoint);

    // Send waypoints to backend
    sendWaypointsToBackend();

    addLog('✅ Waypoint saved: ' + name + ' at (' + x.toFixed(2) + ', ' + y.toFixed(2) + ')');
    alert('Waypoint "' + name + '" saved successfully!');

    // Clear form
    document.getElementById('waypoint-name').value = '';
    document.getElementById('waypoint-desc').value = '';
    document.getElementById('waypoint-x').value = '';
    document.getElementById('waypoint-y').value = '';
    document.getElementById('waypoint-yaw').value = '0.0';
    document.getElementById('waypoint-form').style.display = 'none';

    // Disable waypoint mode
    waypointMode = false;
    toggleWaypointMode();

    // Update waypoint list display
    updateWaypointList();

    // Redraw map with waypoints
    drawMap();
}

function cancelWaypoint() {
    document.getElementById('waypoint-form').style.display = 'none';
    document.getElementById('waypoint-name').value = '';
    document.getElementById('waypoint-desc').value = '';
    document.getElementById('waypoint-x').value = '';
    document.getElementById('waypoint-y').value = '';
    document.getElementById('waypoint-yaw').value = '0.0';
}

function showWaypointList() {
    updateWaypointList();
    var listDiv = document.getElementById('waypoint-list');
    if (listDiv.style.display === 'none' || listDiv.innerHTML === '') {
        listDiv.style.display = 'block';
    } else {
        listDiv.style.display = 'none';
    }
}

function updateWaypointList() {
    var listDiv = document.getElementById('waypoint-list');

    if (currentWaypoints.length === 0) {
        listDiv.innerHTML = '<p style="color: #666; padding: 10px;">No waypoints saved yet. Click "Add Waypoint" to create one.</p>';
        return;
    }

    var html = '<div style="background: white; border-radius: 8px; padding: 10px;">';
    html += '<h4 style="margin-top: 0;">Saved Waypoints (' + currentWaypoints.length + ')</h4>';

    currentWaypoints.forEach(function(wp, index) {
        html += '<div style="border-bottom: 1px solid #eee; padding: 8px; display: flex; justify-content: space-between; align-items: center;">';
        html += '<div>';
        html += '<strong style="color: #333;">' + wp.name + '</strong><br>';
        html += '<small style="color: #666;">X: ' + wp.x.toFixed(2) + ', Y: ' + wp.y.toFixed(2) + ', Yaw: ' + wp.yaw.toFixed(2) + '</small>';
        if (wp.description) {
            html += '<br><small style="color: #999;">' + wp.description + '</small>';
        }
        html += '</div>';
        html += '<div>';
        html += '<button onclick="navigateToWaypoint(' + index + ')" style="padding: 5px 10px; background: #007bff; color: white; border: none; border-radius: 4px; margin-right: 5px; cursor: pointer;">Go</button>';
        html += '<button onclick="deleteWaypoint(' + index + ')" style="padding: 5px 10px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer;">Delete</button>';
        html += '</div>';
        html += '</div>';
    });

    html += '</div>';
    listDiv.innerHTML = html;
    listDiv.style.display = 'block';
}

function deleteWaypoint(index) {
    var wp = currentWaypoints[index];
    if (confirm('Delete waypoint "' + wp.name + '"?')) {
        currentWaypoints.splice(index, 1);
        addLog('🗑️ Deleted waypoint: ' + wp.name);

        // Send updated waypoints to backend
        sendWaypointsToBackend();

        updateWaypointList();
        drawMap();
    }
}

function navigateToWaypoint(index) {
    var wp = currentWaypoints[index];
    addLog('🎯 Navigating to waypoint: ' + wp.name);

    // TODO: Send navigation goal to Nav2
    // This would use a goal pose publisher or action client
    alert('Navigation to "' + wp.name + '" would be implemented here.\nPosition: (' + wp.x.toFixed(2) + ', ' + wp.y.toFixed(2) + ')');
}

function sendWaypointsToBackend() {
    // Send current waypoints array to backend via ROS topic
    console.log('[DEBUG] sendWaypointsToBackend called, currentWaypoints:', currentWaypoints);

    if (!ros || !ros.isConnected) {
        addLog('⚠️ Cannot send waypoints: ROS not connected');
        console.error('[ERROR] ROS not connected');
        return;
    }

    if (currentWaypoints.length === 0) {
        addLog('ℹ️ No waypoints to send (empty list)');
        console.log('[DEBUG] No waypoints to send');
        return;
    }

    var waypointsTopic = new ROSLIB.Topic({
        ros: ros,
        name: '/set_waypoints_data',
        messageType: 'std_msgs/msg/String'
    });

    var waypointsJSON = JSON.stringify(currentWaypoints);
    console.log('[DEBUG] Sending waypoints JSON:', waypointsJSON);

    var waypointsMsg = new ROSLIB.Message({
        data: waypointsJSON
    });

    waypointsTopic.publish(waypointsMsg);
    addLog('📤 Sent ' + currentWaypoints.length + ' waypoints to backend');
    console.log('[SUCCESS] Published ' + currentWaypoints.length + ' waypoints to /set_waypoints_data');
}

// ============================================
// DRAW WAYPOINTS ON MAP
// ============================================

// Modify existing drawMap function to also draw waypoints
var originalDrawMap = drawMap;
drawMap = function() {
    // Call original function
    originalDrawMap();

    // Draw waypoints if available
    if (currentWaypoints.length > 0 && mapData) {
        drawWaypoints();
    }
};

function drawWaypoints() {
    if (!mapData || !mapCanvas || currentWaypoints.length === 0) return;

    var width = mapData.info.width;
    var height = mapData.info.height;
    var resolution = mapData.info.resolution;
    var origin = mapData.info.origin;

    var scaleX = mapCanvas.width / width;
    var scaleY = mapCanvas.height / height;
    var scale = Math.min(scaleX, scaleY);

    var offsetX = (mapCanvas.width - width * scale) / 2;
    var offsetY = (mapCanvas.height - height * scale) / 2;

    currentWaypoints.forEach(function(wp) {
        // Convert world coordinates to canvas coordinates
        var mapX = (wp.x - origin.position.x) / resolution;
        var mapY = (wp.y - origin.position.y) / resolution;

        var canvasX = mapX * scale + offsetX;
        var canvasY = (height - mapY) * scale + offsetY;

        // Draw waypoint marker
        mapContext.save();
        mapContext.translate(canvasX, canvasY);

        // Draw pin/marker
        mapContext.fillStyle = '#0080ff';
        mapContext.strokeStyle = '#ffffff';
        mapContext.lineWidth = 2;

        mapContext.beginPath();
        mapContext.arc(0, 0, 8, 0, Math.PI * 2);
        mapContext.fill();
        mapContext.stroke();

        // Draw waypoint name
        mapContext.fillStyle = '#000000';
        mapContext.font = 'bold 12px Arial';
        mapContext.textAlign = 'center';
        mapContext.fillText(wp.name, 0, -15);

        mapContext.restore();
    });
}

// ============================================
// MAP SELECTION AND LOCALIZATION
// ============================================

let availableMaps = [];
let listMapsService = null;
let loadedMapWaypoints = [];

function loadAvailableMaps() {
    console.log('[DEBUG] Loading available maps...');

    if (!ros || !ros.isConnected) {
        addLog('⚠️ Cannot load maps: ROS not connected');
        alert('Please connect to ROS first');
        return;
    }

    // Create service client if not exists
    if (!listMapsService) {
        listMapsService = new ROSLIB.Service({
            ros: ros,
            name: '/list_available_maps',
            serviceType: 'std_srvs/srv/Trigger'
        });
    }

    // Subscribe to maps list topic
    var mapsListTopic = new ROSLIB.Topic({
        ros: ros,
        name: '/available_maps_list',
        messageType: 'std_msgs/msg/String'
    });

    // Set up one-time subscriber
    mapsListTopic.subscribe(function(message) {
        try {
            var database = JSON.parse(message.data);
            availableMaps = database.maps || [];

            // Populate dropdown
            var selector = document.getElementById('map-selector');
            selector.innerHTML = '<option value="">-- Choose a map --</option>';

            availableMaps.forEach(function(map) {
                var option = document.createElement('option');
                option.value = map.name;
                option.textContent = map.name + ' (' + map.created_date.substring(0, 10) + ')';
                option.dataset.path = map.path + '/' + map.yaml_file;
                selector.appendChild(option);
            });

            addLog('✅ Loaded ' + availableMaps.length + ' maps');
            console.log('[SUCCESS] Loaded maps:', availableMaps);

            // Unsubscribe after receiving
            mapsListTopic.unsubscribe();
        } catch (e) {
            addLog('❌ Failed to parse maps list: ' + e.message);
            console.error('[ERROR] Failed to parse maps:', e);
        }
    });

    // Call service to trigger map list publication
    var request = new ROSLIB.ServiceRequest({});
    listMapsService.callService(request, function(result) {
        if (!result.success) {
            addLog('❌ ' + result.message);
            alert(result.message);
        }
    }, function(error) {
        addLog('❌ Failed to call list maps service: ' + error);
        console.error('[ERROR] Service call failed:', error);
    });
}

function loadSelectedMapWaypoints() {
    var selector = document.getElementById('map-selector');
    var selectedMapName = selector.value;

    if (!selectedMapName) {
        alert('Please select a map first');
        return;
    }

    if (!ros || !ros.isConnected) {
        alert('ROS not connected!');
        return;
    }

    console.log('[DEBUG] Requesting waypoints for map:', selectedMapName);
    addLog('📍 Loading waypoints for map: ' + selectedMapName);

    // Subscribe to waypoints topic FIRST
    var waypointsTopic = new ROSLIB.Topic({
        ros: ros,
        name: '/map_waypoints',
        messageType: 'std_msgs/msg/String'
    });

    // Set up timeout in case no response
    var timeoutId = setTimeout(function() {
        addLog('⚠️ No response after 5 seconds. Backend may not be running.');
        console.warn('[WARN] Waypoint request timed out');
        waypointsTopic.unsubscribe();
    }, 5000);

    // Set up subscriber
    waypointsTopic.subscribe(function(message) {
        clearTimeout(timeoutId); // Cancel timeout

        console.log('[DEBUG] Received waypoint data:', message.data);

        try {
            var waypointsData = JSON.parse(message.data);
            loadedMapWaypoints = waypointsData.waypoints || [];

            addLog('✅ Loaded ' + loadedMapWaypoints.length + ' waypoints from map');
            console.log('[SUCCESS] Loaded waypoints:', loadedMapWaypoints);

            // Display waypoints in the list
            displayLoadedWaypoints();

            // Unsubscribe after receiving
            waypointsTopic.unsubscribe();
        } catch (e) {
            addLog('❌ Failed to parse waypoints: ' + e.message);
            console.error('[ERROR] Failed to parse waypoints:', e);
            console.error('[ERROR] Raw data:', message.data);
            waypointsTopic.unsubscribe();
        }
    });

    // Wait for subscription to be established, then publish request
    setTimeout(function() {
        var requestTopic = new ROSLIB.Topic({
            ros: ros,
            name: '/request_map_waypoints',
            messageType: 'std_msgs/msg/String'
        });

        var requestMsg = new ROSLIB.Message({
            data: selectedMapName
        });

        requestTopic.publish(requestMsg);
        console.log('[DEBUG] Published waypoint request for:', selectedMapName);
    }, 500); // Wait 500ms for subscription to establish
}

function displayLoadedWaypoints() {
    if (loadedMapWaypoints.length === 0) {
        addLog('ℹ️ No waypoints found in this map');
        return;
    }

    // Update the waypoint list display
    var listDiv = document.getElementById('waypoint-list');
    if (!listDiv) return;

    var html = '<div style="background: #e3f2fd; border-radius: 8px; padding: 10px; margin-top: 10px;">';
    html += '<h4 style="margin-top: 0; color: #1976d2;">📍 Loaded Waypoints from Map (' + loadedMapWaypoints.length + ')</h4>';

    loadedMapWaypoints.forEach(function(wp, index) {
        html += '<div style="border-bottom: 1px solid #90caf9; padding: 8px; display: flex; justify-content: space-between; align-items: center;">';
        html += '<div>';
        html += '<strong style="color: #0d47a1;">' + wp.name + '</strong><br>';
        html += '<small style="color: #424242;">X: ' + wp.x.toFixed(2) + ', Y: ' + wp.y.toFixed(2) + ', Yaw: ' + wp.yaw.toFixed(2) + '</small>';
        if (wp.description) {
            html += '<br><small style="color: #616161;">' + wp.description + '</small>';
        }
        html += '</div>';
        html += '<div>';
        html += '<button onclick="navigateToLoadedWaypoint(' + index + ')" style="padding: 5px 10px; background: #1976d2; color: white; border: none; border-radius: 4px; cursor: pointer;">Go</button>';
        html += '</div>';
        html += '</div>';
    });

    html += '</div>';
    listDiv.innerHTML = html + '<hr>' + listDiv.innerHTML;
    listDiv.style.display = 'block';
}

function navigateToLoadedWaypoint(index) {
    var wp = loadedMapWaypoints[index];
    addLog('🎯 Navigating to loaded waypoint: ' + wp.name);

    // TODO: Implement Nav2 action client
    alert('Navigation to "' + wp.name + '" would be implemented here.\nPosition: (' + wp.x.toFixed(2) + ', ' + wp.y.toFixed(2) + ')');
}

function startLocalizationWithMap() {
    var selector = document.getElementById('map-selector');
    var selectedMapName = selector.value;
    var selectedOption = selector.options[selector.selectedIndex];

    if (!selectedMapName) {
        alert('Please select a map first!');
        addLog('❌ No map selected for localization');
        return;
    }

    var mapPath = selectedOption.dataset.path;
    console.log('[DEBUG] Starting localization with map:', mapPath);
    addLog('🗺️ Starting localization with map: ' + selectedMapName);

    // Publish selected map to backend
    var mapSelectionTopic = new ROSLIB.Topic({
        ros: ros,
        name: '/selected_map_for_localization',
        messageType: 'std_msgs/msg/String'
    });

    var mapMsg = new ROSLIB.Message({
        data: mapPath
    });

    mapSelectionTopic.publish(mapMsg);
    console.log('[SUCCESS] Published selected map path:', mapPath);

    // Wait a moment for backend to receive map selection
    setTimeout(function() {
        // Start localization
        startSubsystem('localization');
    }, 200);
}

// Auto-load maps when connected
var originalConnectROS = connectROS;
connectROS = function() {
    originalConnectROS();

    // Wait for connection to establish
    setTimeout(function() {
        if (ros && ros.isConnected) {
            loadAvailableMaps();
        }
    }, 1000);
};
