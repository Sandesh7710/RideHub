const mongoose = require('mongoose');
const crypto   = require('crypto');

const otpSchema = new mongoose.Schema({
  email:     { type: String, required: true, lowercase: true, trim: true },
  otpHash:   { type: String, required: true },          // bcrypt hash of the 6-digit OTP
  purpose:   { type: String, enum: ['reset', 'verify'], default: 'reset' },
  verified:  { type: Boolean, default: false },          // true after OTP is validated
  resetToken:{ type: String, default: '' },              // short-lived token given after OTP verify
  expiresAt: { type: Date,   required: true },
}, { timestamps: true });

// Index so MongoDB auto-removes expired docs (TTL index fires ~60s after expiry)
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, purpose: 1 });

module.exports = mongoose.model('OTP', otpSchema);