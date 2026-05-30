const express   = require('express');
const User      = require('../models/User');
const Booking   = require('../models/Booking');
const Payment   = require('../models/Payment');
const Vehicle   = require('../models/Vehicle');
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

    res.json({
      success: true,
      data: {
        users: userCount,
        bookings: bookingCount,
        vehicles: vehicleCount,
        revenue,
        pendingApprovals,
        pendingRentalDecisions,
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

module.exports = router;