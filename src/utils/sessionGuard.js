import axios from 'axios';

// The server answers these when the login token is missing or expired (backend/middleware/authMiddleware.js).
// The app keeps the user in localStorage, so without this the screen looks logged in while every
// protected action (approve / reject, limits) fails with a technical message.
const EXPIRED_MESSAGES = ['Not authorized, token failed', 'Not authorized, no token'];

const loginPathFor = (role) => (role === 'packaging' ? '/packaging-login' : role === 'store' ? '/store-login' : '/login');

let redirecting = false;

axios.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message;
    if (status === 401 && EXPIRED_MESSAGES.includes(message) && !redirecting) {
      redirecting = true;
      const role = JSON.parse(localStorage.getItem('user') || '{}').role;
      alert('Your login has expired. Please login again.');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = loginPathFor(role);
    }
    return Promise.reject(error);
  }
);

// Every API call carries the login token: the server refuses calls without it.
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const isApiUrl = (url) => typeof url === 'string' && url.startsWith(API_BASE);
const authHeader = () => {
  const token = localStorage.getItem('token');
  return token ? `Bearer ${token}` : null;
};

axios.interceptors.request.use((config) => {
  const auth = authHeader();
  if (auth && isApiUrl(config.url) && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = auth;
  }
  return config;
});

// Some screens use fetch() instead of axios
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url;
  const auth = authHeader();
  if (auth && isApiUrl(url)) {
    const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
    if (!headers.has('Authorization')) headers.set('Authorization', auth);
    init = { ...init, headers };
  }
  const res = await nativeFetch(input, init);
  if (res.status === 401 && isApiUrl(url) && !redirecting) {
    const body = await res.clone().json().catch(() => ({}));
    if (EXPIRED_MESSAGES.includes(body.message)) {
      redirecting = true;
      const role = JSON.parse(localStorage.getItem('user') || '{}').role;
      alert('Your login has expired. Please login again.');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = loginPathFor(role);
    }
  }
  return res;
};

export const isSuperAdmin = () => JSON.parse(localStorage.getItem('user') || '{}').role === 'super_admin';
