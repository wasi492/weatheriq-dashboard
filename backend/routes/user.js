const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

// All user routes require authentication
router.use(authMiddleware);

// ============ FAVORITES ============

// GET /api/user/favorites
router.get('/favorites', (req, res) => {
  const favorites = db.favorites.findAll({ userId: req.user.id });
  res.json({ favorites: favorites.map(f => ({ city: f.city, addedAt: f.addedAt })) });
});

// POST /api/user/favorites
router.post('/favorites', (req, res) => {
  const { city } = req.body;
  if (!city) return res.status(400).json({ error: 'City is required' });

  // Check if already favorited
  const existing = db.favorites.findOne({ userId: req.user.id, city: city.toLowerCase() });
  if (existing) return res.status(400).json({ error: 'City already in favorites' });

  // Limit to 10 favorites
  const count = db.favorites.findAll({ userId: req.user.id }).length;
  if (count >= 10) return res.status(400).json({ error: 'Maximum 10 favorites allowed' });

  db.favorites.insert({
    userId: req.user.id,
    city: city.toLowerCase(),
    displayName: city,
    addedAt: new Date().toISOString(),
  });

  res.status(201).json({ message: 'City added to favorites' });
});

// DELETE /api/user/favorites/:city
router.delete('/favorites/:city', (req, res) => {
  const city = req.params.city.toLowerCase();
  const removed = db.favorites.remove({ userId: req.user.id, city });
  if (removed === 0) return res.status(404).json({ error: 'City not in favorites' });
  res.json({ message: 'City removed from favorites' });
});

// ============ HISTORY ============

// GET /api/user/history
router.get('/history', (req, res) => {
  const history = db.history.findAll({ userId: req.user.id });
  // Return last 20, most recent first
  const sorted = history.sort((a, b) => new Date(b.searchedAt) - new Date(a.searchedAt)).slice(0, 20);
  res.json({ history: sorted });
});

// DELETE /api/user/history
router.delete('/history', (req, res) => {
  db.history.remove({ userId: req.user.id });
  res.json({ message: 'Search history cleared' });
});

// ============ PREFERENCES ============

// GET /api/user/preferences
router.get('/preferences', (req, res) => {
  let prefs = db.preferences.findOne({ userId: req.user.id });
  if (!prefs) {
    prefs = { userId: req.user.id, units: 'metric', theme: 'dark' };
    db.preferences.insert(prefs);
  }
  res.json({ preferences: { units: prefs.units, theme: prefs.theme } });
});

// PUT /api/user/preferences
router.put('/preferences', (req, res) => {
  const { units, theme } = req.body;
  const updates = {};
  if (units && ['metric', 'imperial'].includes(units)) updates.units = units;
  if (theme && ['dark', 'light'].includes(theme)) updates.theme = theme;

  const existing = db.preferences.findOne({ userId: req.user.id });
  if (existing) {
    db.preferences.update({ userId: req.user.id }, updates);
  } else {
    db.preferences.insert({ userId: req.user.id, units: 'metric', theme: 'dark', ...updates });
  }

  res.json({ message: 'Preferences updated' });
});

module.exports = router;
