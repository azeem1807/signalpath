const mongoose = require('mongoose');

const FounderSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    key: { type: String, default: '', trim: true, lowercase: true },
    founderKey: { type: String, default: '', trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    startupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Startup', default: null },
    startupSlug: { type: String, required: true, trim: true, lowercase: true },
    startupName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    emailVerificationStatus: {
      type: String,
      enum: ['test_placeholder', 'verified', 'unverified'],
      default: 'test_placeholder',
    },
    bio: { type: String, default: '', trim: true },
    notableBackground: { type: String, default: '', trim: true },
    focusAreas: { type: [String], default: [] },
    websiteUrl: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    linkedinUrl: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Founder', FounderSchema);

