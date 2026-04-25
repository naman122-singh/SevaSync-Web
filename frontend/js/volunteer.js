document.addEventListener('DOMContentLoaded', async () => {
    // Auth check
    const token = ApiService.getToken();
    if (!token || ApiService.getUserRole() !== 'volunteer') {
        window.location.href = 'index.html';
        return;
    }

    try {
        const user = await ApiService.getMe();
        document.getElementById('user-name').textContent = user.name;
    } catch (err) {
        ApiService.removeToken();
        window.location.href = 'index.html';
    }

    document.getElementById('logout-btn').addEventListener('click', () => {
        ApiService.removeToken();
        window.location.href = 'index.html';
    });

    // Initialize Map
    const map = L.map('volunteer-map').setView([40.7128, -74.0060], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);
    let currentMarker = null;

    document.getElementById('refresh-btn').addEventListener('click', loadTasks);

    let allTasks = [];

    async function loadTasks() {
        const list = document.getElementById('tasks-list');
        list.innerHTML = '<p>Loading tasks...</p>';
        
        try {
            allTasks = await ApiService.getTasks();
            
            if (allTasks.length === 0) {
                list.innerHTML = '<p>You have no assigned tasks currently.</p>';
                document.getElementById('task-actions').style.display = 'none';
                if(currentMarker) map.removeLayer(currentMarker);
                return;
            }
            
            list.innerHTML = '';
            
            // Sort active first
            allTasks.sort((a, b) => {
                if(a.status !== 'completed' && b.status === 'completed') return -1;
                if(a.status === 'completed' && b.status !== 'completed') return 1;
                return new Date(b.created_at) - new Date(a.created_at);
            });

            allTasks.forEach(task => {
                const req = task.request;
                const card = document.createElement('div');
                card.className = 'card';
                card.style.cursor = 'pointer';
                
                let badgeClass = 'badge-low';
                if(task.status === 'assigned') badgeClass = 'badge-medium';
                if(task.status === 'accepted') badgeClass = 'badge-high'; // Show as active/in-progress

                card.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: start;" class="mb-1">
                        <h3 style="margin:0">${req.title}</h3>
                        <span class="badge ${badgeClass}" style="background:#e0e0e0; color:#333;">${task.status.toUpperCase()}</span>
                    </div>
                    <p class="text-sm mb-1">${req.description}</p>
                    <div class="text-sm" style="color: var(--primary-color);">Click to view location</div>
                `;
                
                card.addEventListener('click', () => selectTask(task.id));
                list.appendChild(card);
            });
            
            // Auto select first task
            if(allTasks.length > 0) {
                selectTask(allTasks[0].id);
            }
            
        } catch (err) {
            list.innerHTML = `<p style="color:red">Error: ${err.message}</p>`;
        }
    }

    function selectTask(taskId) {
        const task = allTasks.find(t => t.id === taskId);
        if(!task) return;
        
        const req = task.request;
        document.getElementById('detail-title').textContent = req.title;
        
        // Update Map
        if(currentMarker) map.removeLayer(currentMarker);
        
        let markerColor = 'blue';
        if(task.status === 'completed') markerColor = 'green';
        
        currentMarker = L.circleMarker([req.lat, req.lng], {
            color: markerColor,
            fillColor: markerColor,
            fillOpacity: 0.8,
            radius: 10
        }).addTo(map);
        
        map.setView([req.lat, req.lng], 14);

        // Action Buttons
        const actionsDiv = document.getElementById('task-actions');
        actionsDiv.style.display = 'flex';
        actionsDiv.innerHTML = '';
        
        if (task.status === 'assigned') {
            actionsDiv.innerHTML = `
                <button class="btn btn-primary" onclick="updateTask(${task.id}, 'accepted')">Accept Task</button>
                <button class="btn btn-secondary" onclick="updateTask(${task.id}, 'rejected')">Decline</button>
            `;
        } else if (task.status === 'accepted') {
            actionsDiv.innerHTML = `
                <button class="btn btn-primary" style="background-color: var(--success-color);" onclick="updateTask(${task.id}, 'completed')">Mark as Completed</button>
            `;
        } else if (task.status === 'completed') {
            actionsDiv.innerHTML = `<span style="color: var(--success-color); font-weight: 600;">Task Completed. Thank you!</span>`;
        }
    }

    window.updateTask = async function(taskId, status) {
        try {
            await ApiService.updateTaskStatus(taskId, status);
            loadTasks(); // Refresh
        } catch(err) {
            alert('Failed to update task: ' + err.message);
        }
    }

    loadTasks();
});
