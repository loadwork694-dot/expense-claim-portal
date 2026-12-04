const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  migrationKey: { type: String, select: false }
}, { timestamps: true });

companySchema.index({ migrationKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Company', companySchema);
