const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const {
  connectDB,
  disconnectDB,
  readLocalStore,
  writeLocalStore,
} = require('../config/db');
const Startup = require('../models/Startup');
const Founder = require('../models/Founder');

const SEED_FILE_PATH = path.join(__dirname, '..', 'data', 'startupsSeed.json');

function loadSeedData() {
  const raw = fs.readFileSync(SEED_FILE_PATH, 'utf8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed.startups) || !Array.isArray(parsed.founders)) {
    throw new Error('Invalid startupsSeed.json: expected startups and founders arrays.');
  }

  return parsed;
}

function deterministicId(prefix, slug) {
  const hash = crypto.createHash('sha1').update(`${prefix}:${slug}`).digest('hex').slice(0, 24);
  return hash;
}

async function seedMongo(seedData) {
  const startupMap = new Map();

  for (const startup of seedData.startups) {
    const doc = await Startup.findOneAndUpdate(
      { slug: startup.slug },
      { $set: startup },
      { upsert: true, new: true, runValidators: true }
    );
    startupMap.set(doc.slug, doc);
  }

  let foundersCount = 0;
  for (const founder of seedData.founders) {
    const linkedStartup = startupMap.get(founder.startupSlug);
    const payload = {
      ...founder,
      startupId: linkedStartup ? linkedStartup._id : null,
    };

    await Founder.findOneAndUpdate(
      { slug: founder.slug },
      { $set: payload },
      { upsert: true, new: true, runValidators: true }
    );
    foundersCount += 1;
  }

  return {
    mode: 'mongodb',
    startupsSeeded: startupMap.size,
    foundersSeeded: foundersCount,
  };
}

function seedJsonFallback(seedData) {
  const store = readLocalStore();
  const now = new Date().toISOString();

  const existingStartupsBySlug = new Map(
    (store.startups || []).map((item) => [item.slug, item])
  );
  const existingFoundersBySlug = new Map(
    (store.founders || []).map((item) => [item.slug, item])
  );

  const startupIdBySlug = new Map();
  const seededStartups = seedData.startups.map((startup) => {
    const prev = existingStartupsBySlug.get(startup.slug);
    const _id = (prev && prev._id) || deterministicId('startup', startup.slug);
    startupIdBySlug.set(startup.slug, _id);
    return {
      _id,
      ...startup,
      createdAt: (prev && prev.createdAt) || now,
      updatedAt: now,
    };
  });

  const seededFounders = seedData.founders.map((founder) => {
    const prev = existingFoundersBySlug.get(founder.slug);
    const _id = (prev && prev._id) || deterministicId('founder', founder.slug);
    return {
      _id,
      ...founder,
      startupId: startupIdBySlug.get(founder.startupSlug) || null,
      createdAt: (prev && prev.createdAt) || now,
      updatedAt: now,
    };
  });

  writeLocalStore({
    ...store,
    startups: seededStartups,
    founders: seededFounders,
  });

  return {
    mode: 'json',
    startupsSeeded: seededStartups.length,
    foundersSeeded: seededFounders.length,
  };
}

async function seedDatabase() {
  const seedData = loadSeedData();
  const dbState = await connectDB();

  if (dbState.mode === 'mongodb') {
    return seedMongo(seedData);
  }
  return seedJsonFallback(seedData);
}

if (require.main === module) {
  seedDatabase()
    .then(async (result) => {
      console.log(
        `[seed] Seeded ${result.startupsSeeded} startups and ${result.foundersSeeded} founders (${result.mode} mode).`
      );
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[seed] Failed to seed database:', err);
      await disconnectDB();
      process.exit(1);
    });
}

module.exports = {
  seedDatabase,
  loadSeedData,
};

