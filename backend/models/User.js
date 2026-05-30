const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  phone:    { type: String, default: '' },
  address:  { type: String, default: '' },
  role:     { type: String, enum: ['user', 'admin'], default: 'user' },

  // Driving license — must be verified by admin before user can book
  license: {
    number:      { type: String, default: '' },
    image:       { type: String, default: '' },   // base64 data URL
    expiry:      { type: Date },
    verified:    { type: Boolean, default: false },
    submittedAt: { type: Date },
    // Admin review fields
    status:      { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminNote:   { type: String, default: '' },   // reason for rejection etc.
    reviewedAt:  { type: Date },
    reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
}, { timestamps: true });

/* hash password before saving */
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

/* compare plain password to hash */
userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

/* strip password from JSON output */
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);