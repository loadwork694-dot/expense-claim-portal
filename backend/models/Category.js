const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true,
    index: true
  },
  name: { type: String, required: true, trim: true },
  limitPerClaim: { type: Number, required: true, min: 1 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

categorySchema.index({ companyId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);