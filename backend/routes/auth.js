const express   = require('express');
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');
const crypto   = require('crypto');
const User     = require('../models/User');
const OTP      = require('../models/OTP');
const auth     = require('../middleware/auth');
const { sendOTPEmail } = require('../utils/mailer');
const router   = express.Router();

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

/* ════════════════════════════════════════════════════
   POST /api/auth/send-register-otp
════════════════════════════════════════════════════ */
router.post('/send-register-otp', async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email)
      return res.status(400).json({ success: false, error: 'Email is required' });

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing)
      return res.status(400).json({ success: false, error: 'Email already registered' });

    const otp     = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    await OTP.deleteMany({ email: email.toLowerCase().trim(), purpose: 'verify' });

    await OTP.create({
      email:     email.toLowerCase().trim(),
      otpHash,
      purpose:   'verify',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    try {
      await sendOTPEmail(email.trim(), otp, name || '');
    } catch (mailErr) {
      console.error('[send-register-otp] Mail error:', mailErr.message);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`\n╔══════════════════════════════╗`);
      console.log(`║  DEV REGISTER OTP for ${email}`);
      console.log(`║  Code: ${otp}`);
      console.log(`╚══════════════════════════════╝\n`);
    }

    res.json({ success: true, message: 'OTP sent to your email. Valid for 10 minutes.' });
  } catch (err) {
    console.error('[send-register-otp]', err.message);
    res.status(500).json({ success: false, error: 'Server error. Please try again.' });
  }
});

/* ════════════════════════════════════════════════════
   POST /api/auth/register
════════════════════════════════════════════════════ */
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, otp } = req.body;

    if (!name || !email || !password || !otp)
      return res.status(400).json({ success: false, error: 'name, email, password and otp are required' });

    if (await User.findOne({ email }))
      return res.status(400).json({ success: false, error: 'Email already registered' });

    const record = await OTP.findOne({
      email:    email.toLowerCase().trim(),
      purpose:  'verify',
      verified: false,
    });

    if (!record)
      return res.status(400).json({ success: false, error: 'No pending OTP found. Please request a new one.' });

    if (record.expiresAt < new Date()) {
      await record.deleteOne();
      return res.status(400).json({ success: false, error: 'OTP has expired. Please request a new one.' });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), record.otpHash);
    if (!isMatch)
      return res.status(400).json({ success: false, error: 'Invalid OTP. Please try again.' });

    await record.deleteOne();

    const user  = await User.create({ name, email, password, role: 'user' });
    const token = sign(user._id);

    res.status(201).json({ success: true, data: { token, user: user.toJSON() } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════
   POST /api/auth/login
════════════════════════════════════════════════════ */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ success: false, error: 'Email and password required' });

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password)))
      return res.status(400).json({ success: false, error: 'Invalid email or password' });

    const token = sign(user._id);
    res.json({ success: true, data: { token, user: user.toJSON() } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════
   GET /api/auth/me
════════════════════════════════════════════════════ */
router.get('/me', auth, (req, res) => {
  res.json({ success: true, data: req.user });
});

/* ════════════════════════════════════════════════════
   PATCH /api/auth/me
════════════════════════════════════════════════════ */
router.patch('/me', auth, async (req, res) => {
  try {
    const { role, password, ...safe } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: safe },
      { new: true, runValidators: true }
    ).select('-password');

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════
   POST /api/auth/license
   User submits driving license — admin must verify it
════════════════════════════════════════════════════ */
router.post('/license', auth, async (req, res) => {
  try {
    const { licenseNumber, licenseImage, licenseExpiry } = req.body;

    if (!licenseNumber || !licenseImage || !licenseExpiry)
      return res.status(400).json({
        success: false,
        error: 'licenseNumber, licenseImage and licenseExpiry are required',
      });

    if (new Date(licenseExpiry) <= new Date())
      return res.status(400).json({ success: false, error: 'License has expired' });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          'license.number':      licenseNumber.trim(),
          'license.image':       licenseImage,
          'license.expiry':      new Date(licenseExpiry),
          'license.verified':    false,          // ← requires admin approval
          'license.submittedAt': new Date(),
          'license.adminNote':   '',             // clear any previous rejection note
          'license.reviewedAt':  null,
          'license.reviewedBy':  null,
          'license.status':      'pending',      // pending | approved | rejected
        },
      },
      { new: true }
    ).select('-password');

    // Notify all admins
    const admins = await User.find({ role: 'admin' }).select('_id');
    const Notification = require('../models/Notification');
    await Promise.all(admins.map(a =>
      Notification.create({
        user:    a._id,
        title:   '🪪 New License Submitted',
        message: `${user.name} submitted a driving license for verification.`,
        type:    'general',
        link:    'licenses',
        meta:    { userId: user._id },
      })
    ));

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════
   GET /api/auth/license
════════════════════════════════════════════════════ */
router.get('/license', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('license');
    res.json({ success: true, data: user.license || null });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════
   POST /api/auth/make-admin
════════════════════════════════════════════════════ */
router.post('/make-admin', async (req, res) => {
  try {
    if (req.headers['x-admin-secret'] !== process.env.ADMIN_SECRET)
      return res.status(403).json({ success: false, error: 'Forbidden' });

    const user = await User.findOneAndUpdate(
      { email: req.body.email },
      { role: 'admin' },
      { new: true }
    ).select('-password');

    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   OTP PASSWORD RESET  (3-step flow)
════════════════════════════════════════════════════════════════ */

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ success: false, error: 'Email is required' });

    const genericOk = {
      success: true,
      message: 'If that email is registered, you will receive an OTP shortly.',
    };

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.json(genericOk);

    const otp     = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    await OTP.deleteMany({ email: user.email, purpose: 'reset' });

    await OTP.create({
      email:     user.email,
      otpHash,
      purpose:   'reset',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    try {
      await sendOTPEmail(user.email, otp, user.name);
    } catch (mailErr) {
      console.error('[forgot-password] Mail error:', mailErr.message);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`\n╔══════════════════════════════╗`);
      console.log(`║  DEV OTP for ${user.email}`);
      console.log(`║  Code: ${otp}`);
      console.log(`╚══════════════════════════════╝\n`);
    }

    res.json(genericOk);
  } catch (err) {
    console.error('[forgot-password]', err.message);
    res.status(500).json({ success: false, error: 'Server error. Please try again.' });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp)
      return res.status(400).json({ success: false, error: 'Email and OTP are required' });

    const record = await OTP.findOne({
      email:    email.toLowerCase().trim(),
      purpose:  'reset',
      verified: false,
    });

    if (!record)
      return res.status(400).json({
        success: false,
        error: 'No pending reset request found. Please request a new OTP.',
      });

    if (record.expiresAt < new Date()) {
      await record.deleteOne();
      return res.status(400).json({
        success: false,
        error: 'OTP has expired. Please request a new one.',
      });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), record.otpHash);
    if (!isMatch)
      return res.status(400).json({ success: false, error: 'Invalid OTP. Please try again.' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    record.verified   = true;
    record.resetToken = resetToken;
    record.expiresAt  = new Date(Date.now() + 5 * 60 * 1000);
    await record.save();

    res.json({
      success: true,
      message: 'OTP verified. You may now set a new password.',
      data:    { resetToken },
    });
  } catch (err) {
    console.error('[verify-otp]', err.message);
    res.status(500).json({ success: false, error: 'Server error. Please try again.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (!email || !resetToken || !newPassword)
      return res.status(400).json({
        success: false,
        error: 'email, resetToken and newPassword are required',
      });

    if (newPassword.length < 6)
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters',
      });

    const record = await OTP.findOne({
      email:      email.toLowerCase().trim(),
      purpose:    'reset',
      verified:   true,
      resetToken,
    });

    if (!record)
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token. Please start over.',
      });

    if (record.expiresAt < new Date()) {
      await record.deleteOne();
      return res.status(400).json({
        success: false,
        error: 'Reset session expired. Please request a new OTP.',
      });
    }

    const user = await User.findOne({ email: record.email });
    if (!user)
      return res.status(404).json({ success: false, error: 'User not found' });

    user.password = newPassword;
    await user.save();

    await record.deleteOne();

    res.json({ success: true, message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('[reset-password]', err.message);
    res.status(500).json({ success: false, error: 'Server error. Please try again.' });
  }
});

module.exports = router;