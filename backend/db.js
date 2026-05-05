const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Simple JSON file-based database
 * Each "collection" is a JSON file in the data/ directory
 */
class JsonDB {
  constructor(collection) {
    this.filePath = path.join(DATA_DIR, `${collection}.json`);
    this._ensureFile();
  }

  _ensureFile() {
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '[]', 'utf-8');
    }
  }

  _read() {
    try {
      const data = fs.readFileSync(this.filePath, 'utf-8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  _write(data) {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  findAll(filter = {}) {
    let data = this._read();
    const keys = Object.keys(filter);
    if (keys.length > 0) {
      data = data.filter(item => keys.every(k => item[k] === filter[k]));
    }
    return data;
  }

  findOne(filter) {
    return this.findAll(filter)[0] || null;
  }

  insert(record) {
    const data = this._read();
    data.push(record);
    this._write(data);
    return record;
  }

  update(filter, updates) {
    const data = this._read();
    const keys = Object.keys(filter);
    let updated = false;
    data.forEach(item => {
      if (keys.every(k => item[k] === filter[k])) {
        Object.assign(item, updates);
        updated = true;
      }
    });
    if (updated) this._write(data);
    return updated;
  }

  remove(filter) {
    const data = this._read();
    const keys = Object.keys(filter);
    const filtered = data.filter(item => !keys.every(k => item[k] === filter[k]));
    const removed = data.length - filtered.length;
    this._write(filtered);
    return removed;
  }
}

// Export collection instances
module.exports = {
  users: new JsonDB('users'),
  favorites: new JsonDB('favorites'),
  history: new JsonDB('history'),
  preferences: new JsonDB('preferences'),
};
