const express        = require('express');
const { v4: uuidv4 } = require('uuid');
const Payment        = require('../models/Payment');
const Booking        = require('../models/Booking');
const User           = require('../models/User');
const auth           = require('../middleware/auth');
const adminOnly      = require('../middleware/adminOnly');
const notify         = require('../utils/notify');
const {
  buildPaymentPayload,
  verifyResponse,
  verifyWithEsewa,
} = require('../utils/esewa');

const router = express.Router();

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const IS_DEV       = process.env.NODE_ENV === 'development';

/* ── GET /api/payments ── */
router.get('/', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    const payments = await Payment.find(filter)
      .populate('user',    'name email')
      .populate('booking', 'vehicleName startDate endDate totalAmount status')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: payments });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/payments/qr-code ── */
router.get('/qr-code', async (req, res) => {
  res.json({ success: true, data: { qrImage: '', note: '' } });
});

/* ── POST /api/payments/qr-code ── */
router.post('/qr-code', auth, adminOnly, async (req, res) => {
  res.json({ success: true, data: { qrImage: '', note: '' } });
});

/* ── POST /api/payments/esewa/initiate ── */
router.post('/esewa/initiate', auth, async (req, res) => {
  try {
    const { bookingId } = req.body;
    if (!bookingId)
      return res.status(400).json({ success: false, error: 'bookingId required' });

    const booking = await Booking.findById(bookingId);
    if (!booking)
      return res.status(404).json({ success: false, error: 'Booking not found' });

    if (req.user.role !== 'admin' && String(booking.user) !== String(req.user._id))
      return res.status(403).json({ success: false, error: 'Forbidden' });

    if (booking.status !== 'approved')
      return res.status(400).json({
        success: false,
        error: booking.status === 'pending'
          ? 'Booking is still awaiting admin approval'
          : `Cannot pay for a booking with status: ${booking.status}`,
      });

    const existingPaid = await Payment.findOne({ booking: bookingId, status: 'paid' });
    if (existingPaid)
      return res.status(400).json({ success: false, error: 'Payment already completed for this booking' });

    await Payment.deleteMany({
      booking: bookingId,
      status:  { $in: ['pending', 'failed'] },
    });

    const transactionUuid = `RH-${Date.now()}-${uuidv4().slice(0, 8).toUpperCase()}`;

    const payment = await Payment.create({
      user:           req.user._id,
      booking:        booking._id,
      amount:         booking.totalAmount || 0,
      description:    `Payment for ${booking.vehicleName}`,
      paymentMethod:  'esewa',
      transactionId:  transactionUuid,
      status:         'pending',
      rentalApproval: 'pending',
    });

    const payload = buildPaymentPayload(booking.totalAmount || 0, transactionUuid);

    res.json({
      success: true,
      data: {
        paymentId:   payment._id,
        esewaFields: payload,
      },
    });
  } catch (err) {
    console.error('[initiate] Error:', err.message);
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── GET /api/payments/esewa/success ── */
router.get('/esewa/success', async (req, res) => {
  try {
    const { data } = req.query;

    console.log('\n======= [eSewa success] HANDLER HIT =======');
    console.log('[eSewa success] data present:', !!data);
    console.log('[eSewa success] IS_DEV:', IS_DEV, '| NODE_ENV:', process.env.NODE_ENV);

    if (!data) {
      console.error('[eSewa success] No data query param');
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=bookings&reason=no_data`,
      });
    }

    try {
      const raw = JSON.parse(Buffer.from(data, 'base64').toString('utf-8'));
      console.log('[eSewa success] Raw eSewa payload:', JSON.stringify(raw, null, 2));
    } catch (e) {
      console.error('[eSewa success] Could not decode base64:', e.message);
    }

    const { isValid, decoded } = verifyResponse(data);
    console.log('[eSewa success] Signature isValid:', isValid);
    console.log('[eSewa success] decoded:', JSON.stringify(decoded, null, 2));

    if (!isValid) {
      console.error('[eSewa success] Signature check failed');
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=bookings&reason=invalid_signature`,
      });
    }

    const { transaction_uuid, total_amount } = decoded;
    console.log('[eSewa success] transaction_uuid:', transaction_uuid);

    const payment = await Payment.findOne({ transactionId: transaction_uuid });
    console.log('[eSewa success] Payment found:', payment
      ? `id=${payment._id} status=${payment.status}`
      : 'NOT FOUND IN DB');

    if (!payment) {
      const recent = await Payment.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select('transactionId status createdAt');
      console.log('[eSewa success] Recent payments in DB:', JSON.stringify(recent, null, 2));
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=bookings&reason=payment_not_found`,
      });
    }

    if (!IS_DEV) {
      console.log('[eSewa success] Production: calling eSewa verify API...');
      const verification = await verifyWithEsewa(
        decoded.product_code,
        total_amount,
        transaction_uuid
      );
      console.log('[eSewa success] Verify API result:', JSON.stringify(verification));
      if (!verification.success) {
        payment.status = 'failed';
        await payment.save();
        return res.json({
          success: false,
          redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=bookings&reason=esewa_verify_failed`,
        });
      }
    } else {
      console.log('[eSewa success] Dev mode — skipping verify API, trusting HMAC');
    }

    payment.status         = 'paid';
    payment.esewaRefId     = decoded.ref_id || decoded.transaction_uuid || transaction_uuid;
    payment.rentalApproval = 'pending';
    await payment.save();
    console.log('[eSewa success] ✅ Payment saved as PAID:', payment._id);

    const booking = await Booking.findById(payment.booking);
    console.log('[eSewa success] Booking:', booking
      ? `id=${booking._id} status=${booking.status}`
      : 'NOT FOUND');

    if (booking) {
      booking.status = 'paid';
      await booking.save();
      console.log('[eSewa success] ✅ Booking saved as PAID:', booking._id);

      const admins = await User.find({ role: 'admin' }).select('_id');
      await Promise.all(admins.map(a => notify(a._id, {
        title:   '💰 eSewa Payment Received',
        message: `Payment of ₹${payment.amount} received for "${booking.vehicleName}". Please approve the rental.`,
        type:    'payment',
        link:    'payments',
        meta:    { paymentId: payment._id },
      })));
      console.log('[eSewa success] Notified', admins.length, 'admin(s)');
    }

    console.log('[eSewa success] ✅ Returning success response');
    console.log('============================================\n');

    return res.json({
      success: true,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=success&tab=bookings&bookingId=${payment.booking}`,
    });

  } catch (err) {
    console.error('[eSewa success] 💥 CRASH:', err.message);
    console.error(err.stack);
    return res.json({
      success: false,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=bookings&reason=server_error`,
    });
  }
});

/* ── GET /api/payments/esewa/failure ── */
router.get('/esewa/failure', async (req, res) => {
  try {
    const { data } = req.query;
    console.log('[eSewa failure] Hit');
    if (data) {
      const { decoded } = verifyResponse(data);
      if (decoded?.transaction_uuid) {
        await Payment.findOneAndUpdate(
          { transactionId: decoded.transaction_uuid },
          { status: 'failed' }
        );
        console.log('[eSewa failure] Marked as failed:', decoded.transaction_uuid);
      }
    }
    return res.json({
      success: false,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=cancelled&tab=bookings`,
    });
  } catch (err) {
    return res.json({
      success: false,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=cancelled&tab=bookings`,
    });
  }
});

/* ── GET /api/payments/esewa/status/:paymentId ── */
router.get('/esewa/status/:paymentId', auth, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.paymentId)
      .populate('booking', 'vehicleName status');
    if (!payment)
      return res.status(404).json({ success: false, error: 'Payment not found' });
    if (String(payment.user) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ success: false, error: 'Forbidden' });
    res.json({ success: true, data: payment });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/payments/:id/rental-decision (admin) ── */
router.patch('/:id/rental-decision', auth, adminOnly, async (req, res) => {
  try {
    const { decision, adminNote = '' } = req.body;
    if (!['approved', 'declined'].includes(decision))
      return res.status(400).json({ success: false, error: "decision must be 'approved' or 'declined'" });

    const payment = await Payment.findById(req.params.id).populate('booking');
    if (!payment)
      return res.status(404).json({ success: false, error: 'Payment not found' });
    if (payment.status !== 'paid')
      return res.status(400).json({ success: false, error: 'Payment not verified yet' });
    if (payment.rentalApproval !== 'pending')
      return res.status(400).json({ success: false, error: 'Rental decision already made' });

    payment.rentalApproval = decision;
    payment.adminNote      = adminNote;

    const booking = await Booking.findById(payment.booking._id || payment.booking);
    if (!booking)
      return res.status(404).json({ success: false, error: 'Booking not found' });

    if (decision === 'approved') {
      booking.status = 'active';
    } else {
      booking.status    = 'cancelled';
      booking.adminNote = adminNote;
      payment.status    = 'refunded';
    }

    await Promise.all([payment.save(), booking.save()]);

    await notify(booking.user, {
      title:   decision === 'approved' ? '🚗 Rental Approved!' : '❌ Rental Declined',
      message: decision === 'approved'
        ? `Your rental of "${booking.vehicleName}" is now active. Enjoy your ride!`
        : `Your rental of "${booking.vehicleName}" was declined. ${adminNote ? 'Reason: ' + adminNote : ''} A refund will be processed.`,
      type:    'payment',
      link:    'bookings',
      meta:    { bookingId: booking._id },
    });

    res.json({ success: true, data: { payment, booking } });
  } catch (err) {
    console.error('[rental-decision] Error:', err.message);
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/payments/:id/verify-qr (admin) ── */
router.patch('/:id/verify-qr', auth, adminOnly, async (req, res) => {
  try {
    const { approved, transactionId, adminNote = '' } = req.body;
    const payment = await Payment.findById(req.params.id).populate('booking');
    if (!payment)
      return res.status(404).json({ success: false, error: 'Payment not found' });

    payment.adminNote = adminNote;
    if (transactionId) payment.esewaRefId = transactionId;

    const booking = await Booking.findById(payment.booking._id || payment.booking);

    if (approved) {
      payment.status         = 'paid';
      payment.rentalApproval = 'pending';
      if (booking) { booking.status = 'paid'; await booking.save(); }
    } else {
      payment.status = 'failed';
    }

    await payment.save();
    res.json({ success: true, data: { payment, booking } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── GET /api/payments/admin/all ── */
router.get('/admin/all', auth, adminOnly, async (req, res) => {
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