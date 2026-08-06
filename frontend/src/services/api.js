import axios from 'axios';

/*
 * Production:
 *   Frontend and backend are deployed under the same Vercel domain.
 *   /api requests are routed to the FastAPI service by vercel.json.
 *
 * Local development:
 *   Vite proxies /api to http://localhost:8000.
 *
 * Therefore, NEVER hardcode localhost here.
 */
const BASE_URL = '/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Attach authentication token when available.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('railmate_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Log useful API errors during development.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      console.error(
        'API Error:',
        error.response.status,
        error.response.data
      );
    } else if (error.request) {
      console.error('No response received from API.');
    } else {
      console.error('API request error:', error.message);
    }

    return Promise.reject(error);
  }
);

// -------------------- Authentication --------------------

export const registerUser = (data) => {
  return api.post('/auth/register', data);
};

export const loginUser = (data) => {
  return api.post('/auth/login', data);
};

// -------------------- Reservation Reminder --------------------

export const calculateARP = (journey_date) => {
  return api.post('/reminders/calculate-arp', {
    journey_date,
  });
};

export const getReminders = () => {
  return api.get('/reminders/');
};

export const createReminder = (data) => {
  return api.post('/reminders/', data);
};

export const deleteReminder = (reminderId) => {
  return api.delete(`/reminders/${reminderId}`);
};

// -------------------- Waiting List Prediction --------------------

export const predictWL = (data) => {
  return api.post('/predict/wl', data);
};

// -------------------- Delay Prediction --------------------

export const predictDelay = (data) => {
  return api.post('/predict/delay', data);
};

// -------------------- Cancellation --------------------

export const calcCancellation = (data) => {
  return api.post('/cancellation/calculate', data);
};

// -------------------- AI Agent --------------------

export const sendChat = (
  message,
  user_id = 'guest',
  session_id = null
) => {
  return api.post('/ai-agent/chat', {
    message,
    user_id,
    session_id,
  });
};

// -------------------- Health Check --------------------

export const checkBackend = () => {
  return api.get('/health');
};

// -------------------- Train Search (Live) --------------------

export const searchTrains = (from, to, date, options = {}) => {
  return api.get('/trains/search', { params: { from, to, date, ...options } });
};

export const trackTrain = (trainNumber, date) => {
  return api.get(`/trains/${trainNumber}/track`, { params: { date } });
};

export const checkAvailability = (trainNumber, from, to, date, classType, quota) => {
  return api.get(`/trains/${trainNumber}/availability`, {
    params: { from, to, date, class: classType, quota }
  });
};

export const checkPNR = (pnr) => {
  return api.get(`/trains/pnr/${pnr}`);
};

export const getStationBoard = (stationCode, hours) => {
  return api.get(`/stations/${stationCode}/live`, { params: { hours } });
};

export default api;