const mongoose = require('mongoose');

const CitedFactSchema = new mongoose.Schema(
  {
    claim: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const OutreachRecordSchema = new mongoose.Schema(
  {
    userProfileId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', default: null },
    startupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Startup', default: null },
    founderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Founder', default: null },
    startupSlug: { type: String, default: '', trim: true, lowercase: true },
    founderSlug: { type: String, default: '', trim: true, lowercase: true },
    startupName: { type: String, default: '', trim: true },
    founderName: { type: String, default: '', trim: true },
    founderRole: { type: String, default: '', trim: true },
    recipientEmail: { type: String, default: '', trim: true, lowercase: true },
    testSentTo: { type: String, default: '', trim: true, lowercase: true },
    testRedirectEmail: { type: String, default: '', trim: true, lowercase: true },
    tone: {
      type: String,
      enum: ['builder', 'internship', 'product_note'],
      default: 'builder',
    },
    generatorMode: { type: String, default: 'deterministic', trim: true },
    subject: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    matchScore: { type: Number, default: 0, min: 0, max: 100 },
    matchReasons: { type: [String], default: [] },
    groundedFacts: { type: [String], default: [] },
    citedFacts: { type: [CitedFactSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'test_sent', 'sent', 'replied', 'follow_up', 'archived', 'failed'],
      default: 'draft',
    },
    sentAt: { type: Date, default: null },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('OutreachRecord', OutreachRecordSchema);

