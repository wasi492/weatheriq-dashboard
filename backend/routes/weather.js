const express = require('express');
const axios = require('axios');
const { optionalAuth } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

const OWM_BASE = 'https://api.openweathermap.org/data/2.5';

// In-memory cache (5 min TTL)
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  cache.delete(key);
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

// GET /api/weather/current?city=London OR ?lat=...&lon=...
router.get('/current', optionalAuth, async (req, res) => {
  try {
    const { city, lat, lon } = req.query;
    if (!city && (!lat || !lon)) return res.status(400).json({ error: 'City or lat/lon is required' });

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey || apiKey === 'YOUR_API_KEY_HERE') {
      return res.status(500).json({ error: 'API key not configured on server' });
    }

    const cacheKey = city ? `current_${city.toLowerCase()}` : `current_${lat}_${lon}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const params = { appid: apiKey, units: 'metric' };
    if (city) params.q = city;
    else { params.lat = lat; params.lon = lon; }

    const response = await axios.get(`${OWM_BASE}/weather`, { params });

    // Fetch AQI
    try {
      const { lat: respLat, lon: respLon } = response.data.coord;
      const aqiResp = await axios.get(`${OWM_BASE}/air_pollution`, {
        params: { lat: respLat, lon: respLon, appid: apiKey }
      });
      response.data.aqi = aqiResp.data;
    } catch (aqiErr) {
      console.error('AQI fetch error:', aqiErr.message);
    }

    setCache(cacheKey, response.data);

    // Save to search history if user is authenticated
    if (req.user) {
      const historyEntries = db.history.findAll({ userId: req.user.id });
      // Keep only last 20
      if (historyEntries.length >= 20) {
        db.history.remove({ userId: req.user.id });
        historyEntries.slice(-19).forEach(e => db.history.insert(e));
      }
      db.history.insert({
        userId: req.user.id,
        city: response.data.name,
        searchedAt: new Date().toISOString(),
      });
    }

    res.json(response.data);
  } catch (err) {
    if (err.response?.status === 404) {
      return res.status(404).json({ error: 'City not found' });
    }
    if (err.response?.status === 401) {
      return res.status(401).json({ error: 'Invalid API key' });
    }
    console.error('Weather fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch weather data' });
  }
});

// GET /api/weather/forecast?city=London OR ?lat=...&lon=...
router.get('/forecast', async (req, res) => {
  try {
    const { city, lat, lon } = req.query;
    if (!city && (!lat || !lon)) return res.status(400).json({ error: 'City or lat/lon is required' });

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey || apiKey === 'YOUR_API_KEY_HERE') {
      return res.status(500).json({ error: 'API key not configured on server' });
    }

    const cacheKey = city ? `forecast_${city.toLowerCase()}` : `forecast_${lat}_${lon}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const params = { appid: apiKey, units: 'metric' };
    if (city) params.q = city;
    else { params.lat = lat; params.lon = lon; }

    const response = await axios.get(`${OWM_BASE}/forecast`, { params });

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (err) {
    if (err.response?.status === 404) {
      return res.status(404).json({ error: 'City not found' });
    }
    console.error('Forecast fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch forecast data' });
  }
});

// GET /api/weather/compare?cities=London,Paris,Tokyo
router.get('/compare', async (req, res) => {
  try {
    const { cities } = req.query;
    if (!cities) return res.status(400).json({ error: 'Cities parameter required' });

    const cityList = cities.split(',').map(c => c.trim()).filter(Boolean).slice(0, 4);
    if (cityList.length < 2) {
      return res.status(400).json({ error: 'At least 2 cities required' });
    }

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey || apiKey === 'YOUR_API_KEY_HERE') {
      return res.status(500).json({ error: 'API key not configured on server' });
    }

    const results = await Promise.allSettled(
      cityList.map(async city => {
        const cacheKey = `current_${city.toLowerCase()}`;
        const cached = getCached(cacheKey);
        if (cached) return cached;

        const resp = await axios.get(`${OWM_BASE}/weather`, {
          params: { q: city, appid: apiKey, units: 'metric' },
        });
        setCache(cacheKey, resp.data);
        return resp.data;
      })
    );

    const data = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);

    res.json({ cities: data });
  } catch (err) {
    console.error('Compare error:', err.message);
    res.status(500).json({ error: 'Failed to compare cities' });
  }
});

module.exports = router;
