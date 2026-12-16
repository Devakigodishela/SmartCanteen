/* ============================================================================
   SMART CANTEEN - Centralized REST API & Session Utility
   ============================================================================ */
const API_BASE_URL = 'https://smartcanteen-wvir.onrender.com';

const AuthStore = {
    saveSession(authResponse) {
        localStorage.setItem('sc_token', authResponse.token);
        localStorage.setItem('sc_role', authResponse.role);
        localStorage.setItem('sc_user', JSON.stringify({
            id: authResponse.userId,
            name: authResponse.name,
            identifier: authResponse.identifier
        }));
    },
    getToken() {
        return localStorage.getItem('sc_token');
    },
    getRole() {
        return localStorage.getItem('sc_role');
    },
    getUser() {
        const raw = localStorage.getItem('sc_user');
        return raw ? JSON.parse(raw) : null;
    },
    logout(redirectUrl = 'index.html') {
        localStorage.removeItem('sc_token');
        localStorage.removeItem('sc_role');
        localStorage.removeItem('sc_user');
        window.location.href = redirectUrl;
    },
    requireStudent() {
        if (!this.getToken() || this.getRole() !== 'STUDENT') {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    },
    requireAdmin() {
        if (!this.getToken() || this.getRole() !== 'ADMIN') {
            window.location.href = 'admin-login.html';
            return false;
        }
        return true;
    }
};

async function apiRequest(endpoint, options = {}) {
    const isAuthRoute = endpoint.startsWith('/api/auth/');
    const token = isAuthRoute ? null : AuthStore.getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(options.headers || {})
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new Error(data.error || 'Session expired or unauthorized access. Please log in again.');
        }
        throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    return data;
}

function formatCurrency(amount) {
    return `₹${Number(amount || 0).toFixed(2)}`;
}

function showAlert(elementId, message, type = 'error') {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = message;
}
