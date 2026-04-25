document.addEventListener('DOMContentLoaded', async () => {
    // Auth check
    const token = ApiService.getToken();
    if (!token || ApiService.getUserRole() !== 'admin') {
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
    const map = L.map('admin-map').setView([40.7128, -74.0060], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);

    let mapMarkers = [];

    document.getElementById('refresh-btn').addEventListener('click', loadDashboard);
    document.getElementById('refresh-vol-btn').addEventListener('click', loadVolunteers);

    const modal = document.getElementById('assign-modal');
    document.getElementById('close-modal').addEventListener('click', () => {
        modal.style.display = 'none';
    });

    let currentAssignRequestId = null;

    async function loadDashboard() {
        const list = document.getElementById('requests-list');
        list.innerHTML = '<p>Loading feed...</p>';
        
        try {
            const requests = await ApiService.getRequests();
            
            // Clear map markers
            mapMarkers.forEach(m => map.removeLayer(m));
            mapMarkers = [];
            
            let pending = 0, progress = 0, completed = 0;
            
            list.innerHTML = '';
            
            // Sort pending first, then by date
            requests.sort((a, b) => {
                if (a.status === 'pending' && b.status !== 'pending') return -1;
                if (a.status !== 'pending' && b.status === 'pending') return 1;
                return new Date(b.created_at) - new Date(a.created_at);
            });

            requests.forEach(req => {
                // Update stats
                if(req.status === 'pending') pending++;
                if(req.status === 'in_progress') progress++;
                if(req.status === 'completed') completed++;

                // Add to map
                let markerColor = 'blue';
                if(req.status === 'pending') markerColor = 'red';
                else if(req.status === 'completed') markerColor = 'green';
                
                const marker = L.circleMarker([req.lat, req.lng], {
                    color: markerColor,
                    fillColor: markerColor,
                    fillOpacity: 0.5,
                    radius: 8
                }).bindPopup(`<b>${req.title}</b><br>${req.status}`).addTo(map);
                mapMarkers.push(marker);

                // Add to list
                const date = new Date(req.created_at).toLocaleString();
                
                const card = document.createElement('div');
                card.className = 'card';
                card.style.display = 'flex';
                card.style.justifyContent = 'space-between';
                card.style.alignItems = 'center';
                
                let actionBtn = '';
                if(req.status === 'pending') {
                    actionBtn = `<button class="btn btn-primary btn-sm assign-btn" data-id="${req.id}" data-title="${req.title}">Find Volunteer</button>`;
                } else {
                    actionBtn = `<span class="badge" style="background:#e0e0e0; color:#333;">${req.status.toUpperCase()}</span>`;
                }

                card.innerHTML = `
                    <div style="flex: 1;">
                        <h3 class="mb-1">${req.title} <span class="badge badge-${req.urgency}">${req.urgency}</span></h3>
                        <p class="text-sm mb-1">${req.description}</p>
                        <div class="text-sm" style="display: flex; gap: 1rem;">
                            <span><b>Category:</b> ${req.category}</span>
                            <span><b>Date:</b> ${date}</span>
                        </div>
                    </div>
                    <div style="margin-left: 2rem;">
                        ${actionBtn}
                    </div>
                `;
                
                list.appendChild(card);
            });
            
            document.getElementById('stat-pending').textContent = pending;
            document.getElementById('stat-progress').textContent = progress;
            document.getElementById('stat-completed').textContent = completed;
            
            // Adjust map bounds
            if (mapMarkers.length > 0) {
                const group = new L.featureGroup(mapMarkers);
                map.fitBounds(group.getBounds().pad(0.1));
            }

            // Attach assign events
            document.querySelectorAll('.assign-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const reqId = e.target.getAttribute('data-id');
                    const title = e.target.getAttribute('data-title');
                    openAssignModal(reqId, title);
                });
            });
            
        } catch (err) {
            list.innerHTML = `<p style="color:red">Error: ${err.message}</p>`;
        }
    }

    async function openAssignModal(reqId, title) {
        currentAssignRequestId = reqId;
        document.getElementById('modal-req-details').textContent = `Request: ${title}`;
        modal.style.display = 'flex';
        
        const container = document.getElementById('matches-container');
        container.innerHTML = '<div class="spinner"></div><p>Running matching engine...</p>';
        
        try {
            const matches = await ApiService.getMatches(reqId);
            
            if(matches.length === 0) {
                container.innerHTML = '<p>No volunteers found in the system.</p>';
                return;
            }
            
            container.innerHTML = '';
            matches.forEach(m => {
                const vol = m.volunteer;
                const div = document.createElement('div');
                div.className = 'match-item';
                div.innerHTML = `
                    <div>
                        <div style="font-weight: 600;">${vol.name}</div>
                        <div class="text-sm">Skills: ${vol.skills || 'None listed'}</div>
                        <div class="text-sm">Distance: ${m.distance_km} km | Match Score: <span style="color:var(--primary-color); font-weight:bold;">${m.score}</span></div>
                    </div>
                    <button class="btn btn-secondary btn-sm do-assign-btn" data-vol-id="${vol.id}">Assign</button>
                `;
                container.appendChild(div);
            });

            document.querySelectorAll('.do-assign-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const volId = e.target.getAttribute('data-vol-id');
                    try {
                        e.target.disabled = true;
                        e.target.textContent = 'Assigning...';
                        await ApiService.assignTask(currentAssignRequestId, volId);
                        modal.style.display = 'none';
                        loadDashboard(); // Refresh
                    } catch(err) {
                        alert(err.message);
                        e.target.disabled = false;
                        e.target.textContent = 'Assign';
                    }
                });
            });

        } catch (err) {
            container.innerHTML = `<p style="color:red">Error: ${err.message}</p>`;
        }
    }

    async function loadVolunteers() {
        const list = document.getElementById('volunteers-list');
        list.innerHTML = '<p>Loading volunteers...</p>';
        
        try {
            const volunteers = await ApiService.getVolunteers();
            
            if (volunteers.length === 0) {
                list.innerHTML = '<p>No volunteers registered yet.</p>';
                return;
            }
            
            list.innerHTML = '';
            
            volunteers.forEach(vol => {
                const card = document.createElement('div');
                card.className = 'card';
                let ratingHtml = vol.rating_count > 0 
                    ? `<span style="color:#ffb400; font-weight:bold;">⭐ ${vol.average_rating}</span> (${vol.rating_count} ratings)`
                    : `<span class="text-sm">No ratings yet</span>`;

                card.innerHTML = `
                    <h3 class="mb-1">${vol.name}</h3>
                    <p class="text-sm mb-1"><strong>Email:</strong> ${vol.email}</p>
                    <p class="text-sm mb-1"><strong>Skills:</strong> ${vol.skills || 'None listed'}</p>
                    <div style="margin-top: 0.5rem;">${ratingHtml}</div>
                `;
                list.appendChild(card);
            });
            
        } catch (err) {
            list.innerHTML = `<p style="color:red">Error: ${err.message}</p>`;
        }
    }

    document.getElementById('download-report-btn').addEventListener('click', async (e) => {
        const month = document.getElementById('report-month').value;
        const year = document.getElementById('report-year').value;
        const btn = e.target;
        
        try {
            btn.disabled = true;
            btn.textContent = 'Generating...';
            await ApiService.downloadMonthlyReport(year, month);
        } catch (err) {
            alert('Error generating report: ' + err.message);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Download CSV Report';
        }
    });

    loadDashboard();
    loadVolunteers();
});
