document.addEventListener('DOMContentLoaded', async () => {
    // Auth check
    const token = ApiService.getToken();
    if (!token || ApiService.getUserRole() !== 'ngo') {
        window.location.href = 'index.html';
        return;
    }

    // Load user info
    try {
        const user = await ApiService.getMe();
        document.getElementById('user-name').textContent = user.name;
    } catch (err) {
        console.error(err);
        ApiService.removeToken();
        window.location.href = 'index.html';
    }

    // Logout
    document.getElementById('logout-btn').addEventListener('click', () => {
        ApiService.removeToken();
        window.location.href = 'index.html';
    });

    // Initialize Map
    // Default to a central location (e.g., somewhere in the US or India)
    const map = L.map('map').setView([40.7128, -74.0060], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    let marker;

    map.on('click', function(e) {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;

        document.getElementById('req-lat').value = lat.toFixed(6);
        document.getElementById('req-lng').value = lng.toFixed(6);

        if (marker) {
            marker.setLatLng(e.latlng);
        } else {
            marker = L.marker(e.latlng).addTo(map);
        }
    });

    // Handle Address Search
    document.getElementById('search-address-btn').addEventListener('click', async () => {
        const address = document.getElementById('req-address').value;
        const errorDiv = document.getElementById('req-error');
        if (!address) return;

        try {
            const btn = document.getElementById('search-address-btn');
            btn.textContent = '...';
            btn.disabled = true;

            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`);
            const data = await response.json();

            if (data && data.length > 0) {
                const lat = parseFloat(data[0].lat);
                const lon = parseFloat(data[0].lon);

                document.getElementById('req-lat').value = lat.toFixed(6);
                document.getElementById('req-lng').value = lon.toFixed(6);

                const latlng = [lat, lon];
                if (marker) {
                    marker.setLatLng(latlng);
                } else {
                    marker = L.marker(latlng).addTo(map);
                }
                map.setView(latlng, 15);
                errorDiv.textContent = '';
            } else {
                errorDiv.textContent = 'Address not found. Please try again or click on the map.';
            }
        } catch (err) {
            errorDiv.textContent = 'Error searching address.';
            console.error(err);
        } finally {
            const btn = document.getElementById('search-address-btn');
            btn.textContent = 'Find';
            btn.disabled = false;
        }
    });

    // Handle Form Submit
    document.getElementById('request-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = document.getElementById('submit-req-btn');
        const errorDiv = document.getElementById('req-error');
        const successDiv = document.getElementById('req-success');
        
        errorDiv.textContent = '';
        successDiv.textContent = '';

        const lat = document.getElementById('req-lat').value;
        const lng = document.getElementById('req-lng').value;

        if (!lat || !lng) {
            errorDiv.textContent = 'Please click on the map to set a location.';
            return;
        }

        const requestData = {
            title: document.getElementById('req-title').value,
            description: document.getElementById('req-desc').value,
            category: document.getElementById('req-category').value,
            urgency: document.getElementById('req-urgency').value,
            lat: parseFloat(lat),
            lng: parseFloat(lng)
        };

        try {
            btn.disabled = true;
            btn.textContent = 'Submitting...';
            
            await ApiService.createRequest(requestData);
            
            successDiv.textContent = 'Request submitted successfully!';
            document.getElementById('request-form').reset();
            if(marker) map.removeLayer(marker);
            marker = null;
            
            loadRequests();
            
        } catch (err) {
            errorDiv.textContent = err.message;
        } finally {
            btn.disabled = false;
            btn.textContent = 'Submit Request';
        }
    });

    document.getElementById('refresh-btn').addEventListener('click', loadRequests);

    // Load Requests
    async function loadRequests() {
        const grid = document.getElementById('requests-grid');
        grid.innerHTML = '<p>Loading requests...</p>';
        
        try {
            const requests = await ApiService.getRequests();
            
            if (requests.length === 0) {
                grid.innerHTML = '<p>You have not submitted any requests yet.</p>';
                return;
            }
            
            grid.innerHTML = '';
            
            // Sort by newest first
            requests.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            
            requests.forEach(req => {
                const date = new Date(req.created_at).toLocaleDateString();
                
                let statusBadge = '';
                if(req.status === 'pending') statusBadge = '<span class="badge" style="background: #e0e0e0; color: #333;">Pending</span>';
                else if(req.status === 'assigned') statusBadge = '<span class="badge" style="background: #e3f2fd; color: #1976d2;">Assigned</span>';
                else if(req.status === 'in_progress') statusBadge = '<span class="badge badge-medium">In Progress</span>';
                else if(req.status === 'completed') statusBadge = '<span class="badge badge-low">Completed</span>';

                let rateBtnHtml = '';
                if(req.status === 'completed') rateBtnHtml = `<button class="btn btn-secondary btn-sm mt-1 rate-btn" data-id="${req.id}" data-title="${req.title}">Rate Volunteer</button>`;

                const card = document.createElement('div');
                card.className = 'card';
                card.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: start;" class="mb-1">
                        <h3 style="margin:0">${req.title}</h3>
                        ${statusBadge}
                    </div>
                    <p class="text-sm mb-2">${req.description}</p>
                    <div style="display: flex; justify-content: space-between; align-items: center;" class="mb-1">
                        <span style="font-weight: 500;">${req.category}</span>
                        <span class="badge badge-${req.urgency}">${req.urgency}</span>
                    </div>
                    <div class="text-sm">Submitted: ${date}</div>
                    ${rateBtnHtml}
                `;
                grid.appendChild(card);
            });
            
            // Attach rate events
            document.querySelectorAll('.rate-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const reqId = e.target.getAttribute('data-id');
                    const title = e.target.getAttribute('data-title');
                    openRateModal(reqId, title);
                });
            });
            
        } catch (err) {
            grid.innerHTML = `<p style="color:red">Failed to load requests: ${err.message}</p>`;
        }
    }

    // Rating Modal Logic
    const rateModal = document.getElementById('rate-modal');
    let currentRatingReqId = null;

    document.getElementById('close-rate-modal').addEventListener('click', () => {
        rateModal.style.display = 'none';
    });

    function openRateModal(reqId, title) {
        currentRatingReqId = reqId;
        rateModal.style.display = 'flex';
        document.getElementById('rating-error').textContent = '';
        document.getElementById('rating-form').reset();
    }

    document.getElementById('rating-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('submit-rating-btn');
        const errorDiv = document.getElementById('rating-error');
        errorDiv.textContent = '';
        
        const data = {
            score: parseInt(document.getElementById('rating-score').value),
            review: document.getElementById('rating-review').value
        };
        
        try {
            btn.disabled = true;
            btn.textContent = 'Submitting...';
            await ApiService.submitRating(currentRatingReqId, data);
            rateModal.style.display = 'none';
            alert('Rating submitted successfully!');
            loadRequests();
        } catch (err) {
            errorDiv.textContent = err.message;
        } finally {
            btn.disabled = false;
            btn.textContent = 'Submit Rating';
        }
    });

    // Impact Report
    async function loadImpactReport() {
        try {
            const report = await ApiService.getNgoImpactReport();
            document.getElementById('impact-tasks').textContent = report.tasks_completed;
            document.getElementById('impact-areas').textContent = report.unique_areas_helped;
            document.getElementById('impact-hours').textContent = report.total_volunteer_hours;
        } catch (err) {
            console.error('Failed to load impact report:', err);
        }
    }

    // Initial load
    loadRequests();
    loadImpactReport();
});
