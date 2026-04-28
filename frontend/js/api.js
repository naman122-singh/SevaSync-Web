const API_BASE_URL = 'http://localhost:8000/api';

class ApiService {
    static getToken() {
        return localStorage.getItem('token');
    }

    static setToken(token) {
        localStorage.setItem('token', token);
    }

    static removeToken() {
        localStorage.removeItem('token');
    }
    
    static getUserRole() {
        return localStorage.getItem('role');
    }
    
    static setUserRole(role) {
        localStorage.setItem('role', role);
    }

    static async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            ...options,
            headers,
        };

        if (options.body && !(options.body instanceof FormData)) {
            config.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.detail || 'An error occurred');
            }
            
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth endpoints
    static login(email, password) {
        const formData = new URLSearchParams();
        formData.append('username', email);
        formData.append('password', password);
        
        return fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData.toString()
        }).then(res => {
            if(!res.ok) throw new Error("Invalid credentials");
            return res.json();
        });
    }

    static signup(userData) {
        return this.request('/auth/signup', {
            method: 'POST',
            body: userData,
        });
    }

    static getMe() {
        return this.request('/auth/me');
    }

    // Requests endpoints
    static createRequest(requestData) {
        return this.request('/requests/', {
            method: 'POST',
            body: requestData,
        });
    }

    static getRequests() {
        return this.request('/requests/');
    }

    static getMatches(requestId) {
        return this.request(`/requests/${requestId}/matches`);
    }

    static getVolunteers() {
        return this.request('/users/volunteers');
    }

    static submitRating(requestId, data) {
        return this.request(`/requests/${requestId}/rate`, {
            method: 'POST',
            body: data
        });
    }

    static getNgoImpactReport() {
        return this.request('/requests/ngo/impact-report');
    }

    static async downloadMonthlyReport(year, month) {
        const url = `${API_BASE_URL}/admin/report/monthly?year=${year}&month=${month}`;
        const headers = {
            'Authorization': `Bearer ${this.getToken()}`
        };
        
        const response = await fetch(url, { headers });
        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || 'Failed to download report');
        }
        
        const blob = await response.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = downloadUrl;
        a.download = `SevaSync_Report_${year}_${month.toString().padStart(2, '0')}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(downloadUrl);
    }

    // Users/Tasks endpoints
    static assignTask(taskId, volunteerId) {
        return this.request('/users/tasks', {
            method: 'POST',
            body: { request_id: taskId, volunteer_id: volunteerId }
        });
    }

    static getTasks() {
        return this.request('/users/tasks');
    }

    static updateTaskStatus(taskId, status) {
        return this.request(`/users/tasks/${taskId}`, {
            method: 'PATCH',
            body: { status }
        });
    }
}
