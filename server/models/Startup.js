const mongoose = require('mongoose');

const STARTUP_CATEGORIES = [
  'AI/DevTools',
  'B2B SaaS',
  'Fintech/Infra',
  'Consumer/Health/EdTech',
];

const StartupSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    stage: { type: String, default: '', trim: true },
    foundedYear: { type: Number },
    headquarters: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    productSummary: { type: String, default: '', trim: true },
    techStack: { type: [String], default: [] },
    hiringSignals: { type: [String], default: [] },
    targetRoles: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    websiteUrl: { type: String, default: '', trim: true },
    sourceUrl: { type: String, default: '', trim: true },
    importSource: { type: String, default: 'seed', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Startup', StartupSchema);
module.exports.STARTUP_CATEGORIES = STARTUP_CATEGORIES;

