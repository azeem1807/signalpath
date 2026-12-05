const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const LOCAL_DB_PATH = path.join(__dirname, '..', 'data', 'localDb.json');

const DEFAULT_STORE = {
  userProfiles: [],
  startups: [],
  founders: [],
  outreachRecords: [],
  updatedAt: null,
};

let dbState = {
  mode: 'uninitialized',
  connected: false,
  dbConnected: false,
  reason: null,
  mongoHost: null,
  localDbPath: LOCAL_DB_PATH,
};

/**
 * Ensures the local JSON database file exists and is valid JSON.
 * @returns {object} Parsed local store contents
 */
function ensureLocalStore() {
  const dataDir = path.dirname(LOCAL_DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const initial = { ...DEFAULT_STORE, updatedAt: new Date().toISOString() };
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STORE,
      ...parsed,
    };
  } catch (err) {
    const reset = { ...DEFAULT_STORE, updatedAt: new Date().toISOString() };
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(reset, null, 2), 'utf8');
    return reset;
  }
}

/**
 * Reads the entire local JSON store.
 * @returns {object}
 */
function readLocalStore() {
  return ensureLocalStore();
}

/**
 * Persists updated data to the local JSON store.
 * @param {object} nextStore
 * @returns {object}
 */
function writeLocalStore(nextStore) {
  const dataDir = path.dirname(LOCAL_DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const payload = {
    ...DEFAULT_STORE,
    ...nextStore,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

/**
 * Connects to MongoDB if configured and reachable, otherwise falls back gracefully
 * to local JSON file storage.
 * @returns {Promise<object>} Database connection state
 */
async function connectDB() {
  const useJsonFallback = String(process.env.USE_JSON_FALLBACK || '').toLowerCase() === 'true';
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/signalpath';

  if (useJsonFallback) {
    ensureLocalStore();
    dbState = {
      mode: 'json',
      connected: true,
      dbConnected: false,
      reason: 'USE_JSON_FALLBACK=true',
      mongoHost: null,
      localDbPath: LOCAL_DB_PATH,
    };
    console.log('[db] USE_JSON_FALLBACK=true — using local JSON storage at', LOCAL_DB_PATH);
    return dbState;
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 3000,
    });
    dbState = {
      mode: 'mongodb',
      connected: true,
      dbConnected: true,
      reason: 'Connected to MongoDB',
      mongoHost: conn.connection.host,
      localDbPath: LOCAL_DB_PATH,
    };
    console.log(`[db] Connected to MongoDB: ${conn.connection.host}`);
    return dbState;
  } catch (err) {
    ensureLocalStore();
    dbState = {
      mode: 'json',
      connected: true,
      dbConnected: false,
      reason: `MongoDB unreachable (${err.message}); fell back to local JSON storage`,
      mongoHost: null,
      localDbPath: LOCAL_DB_PATH,
    };
    console.warn(`[db] MongoDB connection failed (${err.message}). Falling back to local JSON storage.`);
    return dbState;
  }
}

/**
 * Closes any active MongoDB connection cleanly (useful for CLI scripts).
 */
async function disconnectDB() {
  if (mongoose.connection && mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Returns the current database mode and connection metadata.
 * @returns {object}
 */
function getDbStatus() {
  return { ...dbState };
}

module.exports = {
  connectDB,
  disconnectDB,
  getDbStatus,
  readLocalStore,
  writeLocalStore,
  LOCAL_DB_PATH,
};

