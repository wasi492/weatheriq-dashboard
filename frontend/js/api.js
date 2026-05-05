/* WeatherIQ API Service - calls our backend */
const API_BASE = window.location.origin + '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('wiq_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  return headers;
}

async function apiRequest(url, options = {}) {
  const res = await fetch(API_BASE + url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const WeatherAPI = {
  getCurrentWeather: (city, lat, lon) => {
    if (city) return apiRequest(`/weather/current?city=${encodeURIComponent(city)}`);
    return apiRequest(`/weather/current?lat=${lat}&lon=${lon}`);
  },
  getForecast: (city, lat, lon) => {
    if (city) return apiRequest(`/weather/forecast?city=${encodeURIComponent(city)}`);
    return apiRequest(`/weather/forecast?lat=${lat}&lon=${lon}`);
  },
  compareCities: (cities) => apiRequest(`/weather/compare?cities=${encodeURIComponent(cities.join(','))}`),

  register: (username, email, password) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) }),
  login: (email, password) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getMe: () => apiRequest('/auth/me'),

  getFavorites: () => apiRequest('/user/favorites'),
  addFavorite: (city) => apiRequest('/user/favorites', { method: 'POST', body: JSON.stringify({ city }) }),
  removeFavorite: (city) => apiRequest(`/user/favorites/${encodeURIComponent(city)}`, { method: 'DELETE' }),

  getHistory: () => apiRequest('/user/history'),
  clearHistory: () => apiRequest('/user/history', { method: 'DELETE' }),

  getPreferences: () => apiRequest('/user/preferences'),
  updatePreferences: (prefs) => apiRequest('/user/preferences', { method: 'PUT', body: JSON.stringify(prefs) }),
};
