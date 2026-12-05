const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB, getDbStatus, readLocalStore } = require('./config/db');
const { getAllStartupsAndFounders } = require('./services/dataStore');
const Startup = require('./models/Startup');
const Founder = require('./models/Founder');
const UserProfile = require('./models/UserProfile');
const OutreachRecord = require('./models/OutreachRecord');
const profileRoutes = require('./routes/profileRoutes');
const matchRoutes = require('./routes/matchRoutes');
const emailRoutes = require('./routes/emailRoutes');
const outreachRoutes = require('./routes/outreachRoutes');
const startupRoutes = require('./routes/startupRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/profile', profileRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/outreach', outreachRoutes);
app.use('/api/startups', startupRoutes);
app.use('/api', matchRoutes);

/**
 * Fetches collection counts from the active storage backend.
 */
async function getCollectionCounts() {
  const status = getDbStatus();

  if (status.mode === 'mongodb') {
    const [startups, founders, userProfiles, outreachRecords] = await Promise.all([
      Startup.countDocuments(),
      Founder.countDocuments(),
      UserProfile.countDocuments(),
      OutreachRecord.countDocuments(),
    ]);
    return { startups, founders, userProfiles, outreachRecords };
  }

  const store = readLocalStore();
  return {
    startups: (store.startups || []).length,
    founders: (store.founders || []).length,
    userProfiles: (store.userProfiles || []).length,
    outreachRecords: (store.outreachRecords || []).length,
  };
}

app.get('/api/health', async (req, res) => {
  try {
    const dbStatus = getDbStatus();
    const counts = await getCollectionCounts();

    res.status(200).json({
      status: 'ok',
      service: 'signalpath-server',
      storageMode: dbStatus.mode,
      dbConnected: Boolean(dbStatus.dbConnected),
      database: {
        connected: dbStatus.connected,
        dbConnected: Boolean(dbStatus.dbConnected),
        mode: dbStatus.mode,
        mongoHost: dbStatus.mongoHost,
        reason: dbStatus.reason,
      },
      counts,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

app.get('/api/seed-preview', async (req, res) => {
  try {
    const { category, limit } = req.query;
    const { source, startups, founders } = await getAllStartupsAndFounders();

    const founderByStartupSlug = new Map();
    for (const founder of founders) {
      if (!founderByStartupSlug.has(founder.startupSlug)) {
        founderByStartupSlug.set(founder.startupSlug, []);
      }
      founderByStartupSlug.get(founder.startupSlug).push(founder);
    }

    const categoryBreakdown = startups.reduce((acc, startup) => {
      acc[startup.category] = (acc[startup.category] || 0) + 1;
      return acc;
    }, {});

    let filteredStartups = startups;
    if (category && typeof category === 'string') {
      const normalized = category.trim().toLowerCase();
      filteredStartups = startups.filter(
        (s) => String(s.category || '').toLowerCase() === normalized
      );
    }

    const parsedLimit = Number(limit);
    if (!Number.isNaN(parsedLimit) && parsedLimit > 0) {
      filteredStartups = filteredStartups.slice(0, parsedLimit);
    }

    const enrichedStartups = filteredStartups.map((startup) => ({
      ...startup,
      founders: founderByStartupSlug.get(startup.slug) || [],
    }));

    const filteredSlugs = new Set(filteredStartups.map((s) => s.slug));
    const filteredFounders = founders.filter((f) => filteredSlugs.has(f.startupSlug));

    res.status(200).json({
      source,
      totalStartups: startups.length,
      totalFounders: founders.length,
      returnedStartups: enrichedStartups.length,
      returnedFounders: filteredFounders.length,
      categories: categoryBreakdown,
      startups: enrichedStartups,
      founders: filteredFounders,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

async function startServer() {
  await connectDB();
  return app.listen(PORT, () => {
    console.log(`[server] SignalPath API running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };

