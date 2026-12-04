const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['Employee', 'Manager', 'Accounts', 'Admin'],
    default: 'Employee'
  },
  requestedRole: {
    type: String,
    enum: ['Employee', 'Manager', 'Accounts', 'Admin']
  },
  department: {
    type: String,
    required: true,
    trim: true,
    default: 'General'
  },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
  bankDetailsEncrypted: { type: String, select: false },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);