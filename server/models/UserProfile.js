const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    summary: { type: String, default: '', trim: true },
    techStack: { type: [String], default: [] },
    url: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const UserProfileSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    testRecipientEmail: { type: String, default: '', trim: true, lowercase: true },
    headline: { type: String, default: '', trim: true },
    bio: { type: String, default: '', trim: true },
    education: { type: mongoose.Schema.Types.Mixed, default: [] },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    targetRoles: { type: [String], default: [] },
    preferredCategories: { type: [String], default: [] },
    preferredLocations: { type: [String], default: [] },
    preferredStages: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0, min: 0 },
    projects: { type: [ProjectSchema], default: [] },
    resumeText: { type: String, default: '' },
    resumeFilename: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UserProfile', UserProfileSchema);

