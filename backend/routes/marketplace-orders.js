const express          = require('express');
const { v4: uuidv4 }   = require('uuid');
const MarketplaceOrder = require('../models/MarketplaceOrder');
const Listing          = require('../models/Listing');
const User             = require('../models/User');
const auth             = require('../middleware/auth');
const adminOnly        = require('../middleware/adminOnly');
const notify           = require('../utils/notify');
const {
  buildPaymentPayload,
  verifyResponse,
  verifyWithEsewa,
} = require('../utils/esewa');

const router = express.Router();

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const IS_DEV       = process.env.NODE_ENV === 'development';

/* ── GET /api/marketplace-orders ── */
router.get('/', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : {
      $or: [{ buyer: req.user._id }, { seller: req.user._id }]
    };
    const orders = await MarketplaceOrder.find(filter)
      .populate('listing', 'name image type listingType')
      .populate('buyer',   'name email phone')
      .populate('seller',  'name email phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/marketplace-orders/all (admin) ── */
router.get('/all', auth, adminOnly, async (req, res) => {
  try {
    const orders = await MarketplaceOrder.find({})
      .populate('listing', 'name image type listingType')
      .populate('buyer',   'name email phone')
      .populate('seller',  'name email phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/marketplace-orders/esewa/success ──
   IMPORTANT: Must be before /:id routes
*/
router.get('/esewa/success', async (req, res) => {
  try {
    const { data } = req.query;
    if (!data) {
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=my-orders&reason=no_data`,
      });
    }

    const { isValid, decoded } = verifyResponse(data);
    if (!isValid) {
      console.error('[eSewa MP success] Invalid signature');
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=my-orders&reason=signature`,
      });
    }

    const { transaction_uuid, total_amount } = decoded;
    console.log('[eSewa MP success] transaction_uuid:', transaction_uuid);

    const order = await MarketplaceOrder.findOne({ esewaTransactionId: transaction_uuid })
      .populate('buyer',  'name email')
      .populate('seller', 'name email');

    if (!order) {
      console.error('[eSewa MP success] Order not found for uuid:', transaction_uuid);
      return res.json({
        success: false,
        redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=my-orders&reason=order_not_found`,
      });
    }

    if (!IS_DEV) {
      const verification = await verifyWithEsewa(
        decoded.product_code,
        total_amount,
        transaction_uuid
      );
      if (!verification.success) {
        console.error('[eSewa MP success] eSewa verify API failed:', verification);
        return res.json({
          success: false,
          redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=my-orders&reason=esewa_verify_failed`,
        });
      }
    }

    order.status     = 'paid';
    order.esewaRefId = decoded.ref_id || transaction_uuid;
    await order.save();
    console.log('[eSewa MP success] Order updated to paid:', order._id);

    if (order.seller) {
      await notify(order.seller._id, {
        title:   '💰 eSewa Payment Received',
        message: `${order.buyer.name} paid ₹${order.totalAmount.toLocaleString()} via eSewa for "${order.listingName}". Admin is verifying.`,
        type:    'payment',
        link:    'my-listings',
      });
    }

    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map(a => notify(a._id, {
      title:   '💰 Marketplace eSewa Payment',
      message: `${order.buyer.name} paid ₹${order.totalAmount.toLocaleString()} for "${order.listingName}". Verify and activate.`,
      type:    'payment',
      link:    'morders',
      meta:    { orderId: order._id },
    })));

    return res.json({
      success: true,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=success&tab=my-orders&orderId=${order._id}`,
    });

  } catch (err) {
    console.error('[eSewa MP success] Error:', err);
    return res.json({
      success: false,
      redirectUrl: `${FRONTEND_URL}/dashboard?payment=failed&tab=my-orders`,
    });
  }
});

/* ── GET /api/marketplace-orders/esewa/failure ── */
router.get('/esewa/failure', async (req, res) => {
  return res.json({
    success: false,
    redirectUrl: `${FRONTEND_URL}/dashboard?payment=cancelled&tab=my-orders`,
  });
});

/* ── POST /api/marketplace-orders ── */
router.post('/', auth, async (req, res) => {
  try {
    const { listingId, orderType, startDate, endDate, buyerNote = '' } = req.body;

    if (!listingId || !orderType)
      return res.status(400).json({ success: false, error: 'listingId and orderType required' });

    const listing = await Listing.findById(listingId).populate('owner', 'name email');
    if (!listing)
      return res.status(404).json({ success: false, error: 'Listing not found' });
    if (listing.status !== 'approved')
      return res.status(400).json({ success: false, error: 'Listing is not available' });
    if (String(listing.owner._id) === String(req.user._id))
      return res.status(400).json({ success: false, error: 'You cannot order your own listing' });

    let totalAmount = 0;
    let rentalDays  = 0;
    if (orderType === 'rent') {
      if (!startDate || !endDate)
        return res.status(400).json({ success: false, error: 'startDate and endDate required for rent' });
      rentalDays  = Math.max(1, Math.ceil((new Date(endDate) - new Date(startDate)) / 86400000));
      totalAmount = rentalDays * (listing.pricePerDay || 0);
    } else {
      totalAmount = listing.salePrice || 0;
    }

    const order = await MarketplaceOrder.create({
      listing:       listing._id,
      listingName:   listing.name,
      buyer:         req.user._id,
      seller:        listing.owner._id,
      orderType,
      startDate:     startDate ? new Date(startDate) : undefined,
      endDate:       endDate   ? new Date(endDate)   : undefined,
      rentalDays,
      totalAmount,
      paymentMethod: 'esewa',
      buyerNote,
      status: 'pending',
    });

    await notify(listing.owner._id, {
      title:   '🛒 New Order Request',
      message: `${req.user.name} wants to ${orderType} your "${listing.name}" for ₹${totalAmount.toLocaleString()}`,
      type:    'order',
      link:    'my-listings',
      meta:    { orderId: order._id },
    });

    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map(a => notify(a._id, {
      title:   '🛒 New Marketplace Order',
      message: `${req.user.name} placed a ${orderType} order for "${listing.name}" (₹${totalAmount.toLocaleString()})`,
      type:    'order',
      link:    'morders',
      meta:    { orderId: order._id },
    })));

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/marketplace-orders/:id/admin-decision (admin) ── */
router.patch('/:id/admin-decision', auth, adminOnly, async (req, res) => {
  try {
    const { decision, adminNote = '' } = req.body;
    if (!['approved', 'rejected'].includes(decision))
      return res.status(400).json({ success: false, error: "decision must be 'approved' or 'rejected'" });

    const order = await MarketplaceOrder.findById(req.params.id)
      .populate('buyer',  'name email')
      .populate('seller', 'name email');
    if (!order)
      return res.status(404).json({ success: false, error: 'Order not found' });
    if (order.status !== 'pending')
      return res.status(400).json({ success: false, error: 'Order already reviewed' });

    order.status    = decision === 'approved' ? 'awaiting_payment' : 'rejected';
    order.adminNote = adminNote;
    await order.save();

    if (decision === 'approved') {
      await notify(order.buyer._id, {
        title:   '✅ Order Approved — Pay with eSewa',
        message: `Your ${order.orderType} request for "${order.listingName}" was approved! Please complete payment of ₹${order.totalAmount.toLocaleString()} via eSewa.`,
        type:    'order',
        link:    'my-orders',
        meta:    { orderId: order._id },
      });
      await notify(order.seller._id, {
        title:   '✅ Order Approved by Admin',
        message: `The order for "${order.listingName}" has been approved. Waiting for buyer eSewa payment.`,
        type:    'order',
        link:    'my-listings',
      });
    } else {
      await notify(order.buyer._id, {
        title:   '❌ Order Rejected',
        message: `Your ${order.orderType} request for "${order.listingName}" was rejected.${adminNote ? ' Reason: ' + adminNote : ''}`,
        type:    'order',
        link:    'marketplace',
      });
    }

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── POST /api/marketplace-orders/:id/esewa/initiate (buyer) ── */
router.post('/:id/esewa/initiate', auth, async (req, res) => {
  try {
    const order = await MarketplaceOrder.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, error: 'Order not found' });
    if (String(order.buyer) !== String(req.user._id))
      return res.status(403).json({ success: false, error: 'Forbidden' });
    if (order.status !== 'awaiting_payment')
      return res.status(400).json({ success: false, error: 'Order not ready for payment' });

    const transactionUuid = `MO-${Date.now()}-${uuidv4().slice(0, 8).toUpperCase()}`;

    order.esewaTransactionId = transactionUuid;
    await order.save();

    const payload = buildPaymentPayload(order.totalAmount, transactionUuid);
    payload.success_url = process.env.ESEWA_MP_SUCCESS_URL;
    payload.failure_url = process.env.ESEWA_MP_FAILURE_URL;

    res.json({
      success: true,
      data: { esewaFields: payload },
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/marketplace-orders/:id/verify-payment (admin) ── */
router.patch('/:id/verify-payment', auth, adminOnly, async (req, res) => {
  try {
    const { verified, adminNote = '' } = req.body;
    const order = await MarketplaceOrder.findById(req.params.id)
      .populate('buyer',  'name email')
      .populate('seller', 'name email');

    if (!order)
      return res.status(404).json({ success: false, error: 'Order not found' });
    if (order.status !== 'paid')
      return res.status(400).json({ success: false, error: 'Order not in paid state' });

    order.adminNote = adminNote;
    if (verified) {
      order.status = order.orderType === 'sell' ? 'completed' : 'active';
      await notify(order.buyer._id, {
        title:   order.orderType === 'sell' ? '🎉 Purchase Complete!' : '🚗 Rental Active!',
        message: `Your ${order.orderType} of "${order.listingName}" is confirmed! ${adminNote || ''}`,
        type:    'payment',
        link:    'my-orders',
      });
      await notify(order.seller._id, {
        title:   '💸 Payment Confirmed',
        message: `Payment for "${order.listingName}" verified. ${order.orderType === 'sell' ? 'Sale complete!' : 'Rental is now active.'}`,
        type:    'payment',
        link:    'my-listings',
      });
    } else {
      order.status = 'awaiting_payment';
      await notify(order.buyer._id, {
        title:   '⚠️ Payment Not Verified',
        message: `Your payment for "${order.listingName}" could not be verified. Please try again.${adminNote ? ' Note: ' + adminNote : ''}`,
        type:    'payment',
        link:    'my-orders',
      });
    }

    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/marketplace-orders/:id/complete (admin) ── */
router.patch('/:id/complete', auth, adminOnly, async (req, res) => {
  try {
    const order = await MarketplaceOrder.findById(req.params.id)
      .populate('buyer',  'name email')
      .populate('seller', 'name email');
    if (!order)
      return res.status(404).json({ success: false, error: 'Order not found' });
    if (order.status !== 'active')
      return res.status(400).json({ success: false, error: 'Order not active' });

    order.status = 'completed';
    await order.save();

    await notify(order.buyer._id, {
      title:   '✅ Rental Completed',
      message: `Your rental of "${order.listingName}" has been marked as completed. Thanks for using RideHub!`,
      type:    'order',
      link:    'my-orders',
    });
    await notify(order.seller._id, {
      title:   '✅ Rental Completed',
      message: `The rental of "${order.listingName}" has been completed.`,
      type:    'order',
      link:    'my-listings',
    });

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/marketplace-orders/:id/cancel (buyer or admin) ── */
router.patch('/:id/cancel', auth, async (req, res) => {
  try {
    const order = await MarketplaceOrder.findById(req.params.id)
      .populate('seller', 'name');
    if (!order)
      return res.status(404).json({ success: false, error: 'Order not found' });
    if (String(order.buyer) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ success: false, error: 'Forbidden' });
    if (!['pending', 'awaiting_payment'].includes(order.status))
      return res.status(400).json({ success: false, error: 'Cannot cancel at this stage' });

    order.status = 'cancelled';
    await order.save();

    await notify(order.seller._id, {
      title:   '🚫 Order Cancelled',
      message: `The order for "${order.listingName}" was cancelled by the buyer.`,
      type:    'order',
      link:    'my-listings',
    });

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;