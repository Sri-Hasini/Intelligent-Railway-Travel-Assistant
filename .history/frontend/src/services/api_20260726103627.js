import axios from 'axios';

const BASE = 'http://localhost:8000/api';

const api = axios.create({ baseURL: BASE });

// Attach JWT token if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('railmate_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth
export const registerUser  = (data) => api.post('/auth/register', data);
export const loginUser     = (data) => api.post('/auth/login', data);

// Reminders
export const calculateARP  = (journey_date) => api.post('/reminders/calculate-arp', { journey_date });
export const getReminders  = () => api.get('/reminders/');

// Predictions
export const predictWL     = (data) => api.post('/predict/wl', data);
export const predictDelay  = (data) => api.post('/predict/delay', data);
export const calcCancellation = (data) => api.post('/cancellation/calculate', data);

// AI Chat
export const sendChat      = (message, user_id = 'guest') => api.post('/ai-agent/chat', { message, user_id });

export default api;
