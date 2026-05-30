const express   = require('express');
const User      = require('../models/User');
const Booking   = require('../models/Booking');
const Payment   = require('../models/Payment');
const Vehicle   = require('../models/Vehicle');
const Notification = require('../models/Notification');
const auth      = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const router    = express.Router();

router.use(auth, adminOnly);

/* ── GET /api/admin/stats ── */
router.get('/stats', async (req, res) => {
  try {
    const [userCount, bookingCount, vehicleCount, paidPayments] = await Promise.all([
      User.countDocuments(),
      Booking.countDocuments(),
      Vehicle.countDocuments(),
      Payment.find({ status: 'paid' }),
    ]);
    const revenue = paidPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const pendingApprovals = await Booking.countDocuments({ status: 'pending' });
    const pendingRentalDecisions = await Payment.countDocuments({ status: 'paid', rentalApproval: 'pending' });
    const pendingLicenses = await User.countDocuments({
      'license.number': { $exists: true, $ne: '' },
      'license.verified': false,
      'license.status': 'pending',
    });

    res.json({
      success: true,
      data: {
        users: userCount,
        bookings: bookingCount,
        vehicles: vehicleCount,
        revenue,
        pendingApprovals,
        pendingRentalDecisions,
        pendingLicenses,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/admin/users ── */
router.get('/users', async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/admin/users/:id ── */
router.patch('/users/:id', async (req, res) => {
  try {
    const { password, ...safe } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { $set: safe }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── DELETE /api/admin/users/:id ── */
router.delete('/users/:id', async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, data: { message: 'User deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/admin/bookings ── */
router.get('/bookings', async (req, res) => {
  try {
    const bookings = await Booking.find({})
      .populate('user',    'name email phone')
      .populate('vehicle', 'name type pricePerDay image')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: bookings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/admin/payments ── */
router.get('/payments', async (req, res) => {
  try {
    const payments = await Payment.find({})
      .populate('user',    'name email')
      .populate('booking', 'vehicleName startDate endDate totalAmount status')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: payments });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ══════════════════════════════════════════════════════
   LICENSE MANAGEMENT
══════════════════════════════════════════════════════ */

/* ── GET /api/admin/licenses?status=pending|verified|rejected|all ── */
router.get('/licenses', async (req, res) => {
  try {
    const { status = 'all' } = req.query;

    const query = {
      role: 'user',
      'license.number': { $exists: true, $ne: '' },
    };

    if (status === 'pending')  {
      query['license.verified'] = false;
      query['license.status']   = 'pending';
    }
    if (status === 'verified') query['license.verified'] = true;
    if (status === 'rejected') {
      query['license.verified'] = false;
      query['license.status']   = 'rejected';
    }

    const users = await User.find(query)
      .select('name email phone license createdAt')
      .sort({ 'license.submittedAt': -1 });

    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/admin/licenses/:userId  — approve or reject ── */
router.patch('/licenses/:userId', async (req, res) => {
  try {
    const { decision, adminNote = '' } = req.body;
    if (!['approved', 'rejected'].includes(decision))
      return res.status(400).json({ success: false, error: "decision must be 'approved' or 'rejected'" });

    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (!user.license?.number)
      return res.status(400).json({ success: false, error: 'User has no license submitted' });

    // Update license fields
    user.license.verified   = decision === 'approved';
    user.license.status     = decision === 'approved' ? 'approved' : 'rejected';
    user.license.adminNote  = adminNote;
    user.license.reviewedAt = new Date();
    user.license.reviewedBy = req.user._id;
    await user.save();

    // Notify the user
    await Notification.create({
      user:    user._id,
      title:   decision === 'approved' ? '✅ License Verified!' : '❌ License Rejected',
      message: decision === 'approved'
        ? 'Your driving license has been verified by an admin. You can now book vehicles on RideHub!'
        : `Your driving license was rejected.${adminNote ? ' Reason: ' + adminNote : ''} Please re-submit with a valid license.`,
      type:    'general',
      link:    'profile',
      meta:    { licenseStatus: decision },
    });

    const safeUser = user.toObject();
    delete safeUser.password;
    res.json({ success: true, data: safeUser });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;