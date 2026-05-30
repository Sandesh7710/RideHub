const express   = require('express');
const Vehicle   = require('../models/Vehicle');
const Booking   = require('../models/Booking');
const auth      = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const router    = express.Router();

/* ── GET /api/vehicles  (public) ── */
router.get('/', async (req, res) => {
  try {
    const { search, type } = req.query;
    const query = { status: 'active' };

    if (search) {
      query.$or = [
        { name:        { $regex: search, $options: 'i' } },
        { type:        { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (type && type !== 'all') query.type = type;

    const vehicles = await Vehicle.find(query).sort({ createdAt: -1 });
    res.json({ success: true, data: vehicles });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/vehicles/:id  (public) ── */
router.get('/:id', async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    res.json({ success: true, data: vehicle });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/vehicles/:id/availability  (public) ── */
router.get('/:id/availability', async (req, res) => {
  try {
    const { start, end } = req.query;
    if (!start || !end)
      return res.status(400).json({ success: false, error: 'start and end required' });

    const conflicts = await Booking.find({
      vehicle: req.params.id,
      status:  { $in: ['active', 'pending', 'paid'] },
      startDate: { $lt: new Date(end) },
      endDate:   { $gt: new Date(start) },
    });

    res.json({ success: true, data: { available: conflicts.length === 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/vehicles  (admin only) ── */
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    if (!req.body.name || !req.body.pricePerDay)
      return res.status(400).json({ success: false, error: 'name and pricePerDay required' });

    const vehicle = await Vehicle.create(req.body);
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/vehicles/:id  (admin only) ── */
router.patch('/:id', auth, adminOnly, async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!vehicle) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    res.json({ success: true, data: vehicle });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── DELETE /api/vehicles/:id  (admin only) ── */
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    const v = await Vehicle.findByIdAndDelete(req.params.id);
    if (!v) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    res.json({ success: true, data: { message: 'Vehicle deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;