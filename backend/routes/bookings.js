const express   = require('express');
const Booking   = require('../models/Booking');
const Vehicle   = require('../models/Vehicle');
const User      = require('../models/User');
const auth      = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const notify    = require('../utils/notify');
const router    = express.Router();

/* ── GET /api/bookings ── */
router.get('/', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    const bookings = await Booking.find(filter)
      .populate('user',    'name email phone')
      .populate('vehicle', 'name type pricePerDay image')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: bookings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/bookings/:id ── */
router.get('/:id', auth, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('user',    'name email phone')
      .populate('vehicle', 'name type pricePerDay image');

    if (!booking)
      return res.status(404).json({ success: false, error: 'Booking not found' });

    if (req.user.role !== 'admin' && String(booking.user._id) !== String(req.user._id))
      return res.status(403).json({ success: false, error: 'Forbidden' });

    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/bookings ── */
router.post('/', auth, async (req, res) => {
  try {
    const { vehicleId, startDate, endDate } = req.body;
    if (!vehicleId || !startDate || !endDate)
      return res.status(400).json({ success: false, error: 'vehicleId, startDate and endDate required' });

    /* ── LICENSE CHECK ── */
    const bookingUser = await User.findById(req.user._id).select('license role');
    if (bookingUser.role !== 'admin') {
      // Must have submitted a license
      if (!bookingUser.license || !bookingUser.license.number) {
        return res.status(403).json({
          success: false,
          error:   'You must upload a driving license before booking a vehicle.',
          code:    'LICENSE_REQUIRED',
        });
      }
      // License must be verified by admin (not just submitted)
      if (!bookingUser.license.verified) {
        const licStatus = bookingUser.license.status || 'pending';
        if (licStatus === 'rejected') {
          return res.status(403).json({
            success: false,
            error:   `Your driving license was rejected by admin.${bookingUser.license.adminNote ? ' Reason: ' + bookingUser.license.adminNote : ''} Please re-submit a valid license.`,
            code:    'LICENSE_REJECTED',
          });
        }
        return res.status(403).json({
          success: false,
          error:   'Your driving license is pending admin verification. You can book once it is approved.',
          code:    'LICENSE_PENDING',
        });
      }
      // License must not be expired
      if (bookingUser.license.expiry && new Date(bookingUser.license.expiry) <= new Date()) {
        return res.status(403).json({
          success: false,
          error:   'Your driving license has expired. Please update it to make bookings.',
          code:    'LICENSE_EXPIRED',
        });
      }
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle)
      return res.status(404).json({ success: false, error: 'Vehicle not found' });

    if (vehicle.status !== 'active')
      return res.status(400).json({ success: false, error: 'Vehicle is not available for booking' });

    /* Conflict check */
    const conflict = await Booking.findOne({
      vehicle:   vehicleId,
      status:    { $nin: ['cancelled'] },
      startDate: { $lt: new Date(endDate) },
      endDate:   { $gt: new Date(startDate) },
    });
    if (conflict)
      return res.status(400).json({ success: false, error: 'Vehicle is not available for the selected dates' });

    const days   = Math.max(1, Math.ceil((new Date(endDate) - new Date(startDate)) / 86400000));
    const amount = days * vehicle.pricePerDay;

    const booking = await Booking.create({
      user:        req.user._id,
      vehicle:     vehicle._id,
      vehicleName: vehicle.name,
      startDate:   new Date(startDate),
      endDate:     new Date(endDate),
      totalAmount: amount,
      status:      'pending',
    });

    /* Notify all admins */
    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map(a => notify(a._id, {
      title:   '📅 New Booking Request',
      message: `${req.user.name} booked "${vehicle.name}" for ₹${amount} (${days} day${days > 1 ? 's' : ''})`,
      type:    'order',
      link:    'bookings',
      meta:    { bookingId: booking._id },
    })));

    res.status(201).json({ success: true, data: booking });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/bookings/:id ── */
router.patch('/:id', auth, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking)
      return res.status(404).json({ success: false, error: 'Booking not found' });

    if (req.user.role === 'admin') {
      const allowedAdminStatuses = ['approved', 'cancelled', 'active', 'completed'];
      if (req.body.status && !allowedAdminStatuses.includes(req.body.status))
        return res.status(400).json({ success: false, error: `Admin can set status to: ${allowedAdminStatuses.join(', ')}` });

      if (req.body.status)    booking.status    = req.body.status;
      if (req.body.adminNote !== undefined) booking.adminNote = req.body.adminNote;

      const statusMessages = {
        approved:  { title: '✅ Booking Approved!', message: `Your booking for "${booking.vehicleName}" has been approved. Please proceed with payment.` },
        cancelled: { title: '❌ Booking Rejected',  message: `Your booking for "${booking.vehicleName}" was rejected.${req.body.adminNote ? ' Reason: ' + req.body.adminNote : ''}` },
        active:    { title: '🚗 Rental Active!',    message: `Your rental of "${booking.vehicleName}" is now active. Enjoy your ride!` },
        completed: { title: '✅ Rental Completed',  message: `Your rental of "${booking.vehicleName}" has been marked as completed. Thank you!` },
      };
      if (statusMessages[req.body.status]) {
        await notify(booking.user, {
          ...statusMessages[req.body.status],
          type: 'order',
          link: 'bookings',
          meta: { bookingId: booking._id },
        });
      }
    } else {
      if (String(booking.user) !== String(req.user._id))
        return res.status(403).json({ success: false, error: 'Forbidden' });

      if (!['pending', 'approved'].includes(booking.status))
        return res.status(400).json({ success: false, error: 'You can only cancel pending or approved bookings' });

      booking.status = 'cancelled';
    }

    await booking.save();
    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await Booking.findByIdAndDelete(req.params.id);
    res.json({ success: true, data: { message: 'Booking deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;