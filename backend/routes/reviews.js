/**
 * /api/reviews
 *
 * GET  /api/reviews?targetType=vehicle&targetId=xxx  – get reviews for a target
 * POST /api/reviews                                   – submit a review
 * GET  /api/reviews/my                               – my submitted reviews
 * DELETE /api/reviews/:id                             – delete own review
 */

const express  = require('express');
const Review   = require('../models/Review');
const Booking  = require('../models/Booking');
const MarketplaceOrder = require('../models/MarketplaceOrder');
const auth     = require('../middleware/auth');
const router   = express.Router();

/* ── GET /api/reviews?targetType=&targetId= ── */
router.get('/', async (req, res) => {
  try {
    const { targetType, targetId } = req.query;
    if (!targetType || !targetId)
      return res.status(400).json({ success: false, error: 'targetType and targetId required' });

    const reviews = await Review.find({ targetType, targetId })
      .populate('reviewer', 'name')
      .sort({ createdAt: -1 });

    const avg = reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;

    res.json({ success: true, data: { reviews, average: avg, count: reviews.length } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/reviews/my ── */
router.get('/my', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ reviewer: req.user._id })
      .sort({ createdAt: -1 });
    res.json({ success: true, data: reviews });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/reviews ── */
router.post('/', auth, async (req, res) => {
  try {
    const { targetType, targetId, targetName, rating, comment, bookingId, orderId } = req.body;

    if (!targetType || !targetId || !rating)
      return res.status(400).json({ success: false, error: 'targetType, targetId and rating required' });

    if (rating < 1 || rating > 5)
      return res.status(400).json({ success: false, error: 'Rating must be 1–5' });

    // Verify the user actually completed a booking/order for this target
    if (bookingId) {
      const booking = await Booking.findById(bookingId);
      if (!booking || String(booking.user) !== String(req.user._id))
        return res.status(403).json({ success: false, error: 'Booking not found or not yours' });
      if (booking.status !== 'completed')
        return res.status(400).json({ success: false, error: 'Can only review completed bookings' });
    }

    if (orderId) {
      const order = await MarketplaceOrder.findById(orderId);
      if (!order || String(order.buyer) !== String(req.user._id))
        return res.status(403).json({ success: false, error: 'Order not found or not yours' });
      if (order.status !== 'completed')
        return res.status(400).json({ success: false, error: 'Can only review completed orders' });
    }

    const review = await Review.create({
      reviewer:    req.user._id,
      reviewerName: req.user.name,
      targetType,
      targetId,
      targetName:  targetName || '',
      rating:      Number(rating),
      comment:     comment || '',
      bookingId:   bookingId || undefined,
      orderId:     orderId   || undefined,
    });

    res.status(201).json({ success: true, data: review });
  } catch (err) {
    if (err.code === 11000)
      return res.status(400).json({ success: false, error: 'You have already reviewed this item' });
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── DELETE /api/reviews/:id ── */
router.delete('/:id', auth, async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, error: 'Review not found' });
    if (String(review.reviewer) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ success: false, error: 'Forbidden' });

    await review.deleteOne();
    res.json({ success: true, data: { message: 'Review deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;