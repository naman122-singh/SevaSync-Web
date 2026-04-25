document.addEventListener('DOMContentLoaded', () => {
    // Check if user is already logged in
    const token = ApiService.getToken();
    if (token) {
        redirectBasedOnRole(ApiService.getUserRole());
    }

    const loginTab = document.getElementById('login-tab');
    const signupTab = document.getElementById('signup-tab');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    
    const roleSelect = document.getElementById('signup-role');
    const volunteerFields = document.getElementById('volunteer-fields');

    // Tab switching
    loginTab.addEventListener('click', () => {
        loginTab.classList.add('active');
        signupTab.classList.remove('active');
        loginForm.classList.add('active');
        signupForm.classList.remove('active');
    });

    signupTab.addEventListener('click', () => {
        signupTab.classList.add('active');
        loginTab.classList.remove('active');
        signupForm.classList.add('active');
        loginForm.classList.remove('active');
    });

    // Role select logic
    roleSelect.addEventListener('change', (e) => {
        if (e.target.value === 'volunteer') {
            volunteerFields.classList.remove('hidden');
        } else {
            volunteerFields.classList.add('hidden');
        }
    });

    // Login Handle
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        const errorDiv = document.getElementById('login-error');
        const btn = document.getElementById('login-btn');
        
        try {
            setLoading(btn, true);
            errorDiv.textContent = '';
            
            const data = await ApiService.login(email, password);
            ApiService.setToken(data.access_token);
            
            // Get user info to know role
            const user = await ApiService.getMe();
            ApiService.setUserRole(user.role);
            
            redirectBasedOnRole(user.role);
            
        } catch (err) {
            errorDiv.textContent = err.message;
        } finally {
            setLoading(btn, false);
        }
    });

    // Signup Handle
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorDiv = document.getElementById('signup-error');
        const btn = document.getElementById('signup-btn');
        
        const userData = {
            name: document.getElementById('signup-name').value,
            email: document.getElementById('signup-email').value,
            password: document.getElementById('signup-password').value,
            role: document.getElementById('signup-role').value,
        };

        if (userData.role === 'volunteer') {
            userData.skills = document.getElementById('signup-skills').value;
            // Mock location for volunteer signup (since we don't have browser geolocation here yet)
            userData.lat = 40.7128 + (Math.random() - 0.5) * 0.1;
            userData.lng = -74.0060 + (Math.random() - 0.5) * 0.1;
        }

        try {
            setLoading(btn, true);
            errorDiv.textContent = '';
            
            await ApiService.signup(userData);
            
            // Auto login after signup
            const loginData = await ApiService.login(userData.email, userData.password);
            ApiService.setToken(loginData.access_token);
            ApiService.setUserRole(userData.role);
            
            redirectBasedOnRole(userData.role);
            
        } catch (err) {
            errorDiv.textContent = err.message;
        } finally {
            setLoading(btn, false);
        }
    });

    function setLoading(btn, isLoading) {
        const text = btn.querySelector('.btn-text');
        const spinner = btn.querySelector('.spinner');
        if (isLoading) {
            text.classList.add('hidden');
            spinner.classList.remove('hidden');
            btn.disabled = true;
        } else {
            text.classList.remove('hidden');
            spinner.classList.add('hidden');
            btn.disabled = false;
        }
    }

    function redirectBasedOnRole(role) {
        if (role === 'admin') window.location.href = 'admin.html';
        else if (role === 'volunteer') window.location.href = 'volunteer.html';
        else if (role === 'ngo') window.location.href = 'ngo.html';
    }
});
