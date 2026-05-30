const express   = require('express');
const Listing   = require('../models/Listing');
const User      = require('../models/User');
const auth      = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const notify    = require('../utils/notify');
const router    = express.Router();

/* ── GET /api/listings  (public — only approved) ── */
router.get('/', async (req, res) => {
  try {
    const { type, listingType, search } = req.query;
    const query = { status: 'approved' };
    if (type && type !== 'all') query.type = type;
    if (listingType && listingType !== 'all')
      query.$or = [{ listingType }, { listingType: 'both' }];
    if (search)
      query.$or = [
        { name:        { $regex: search, $options: 'i' } },
        { brand:       { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    const listings = await Listing.find(query)
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: listings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/listings/my  (authenticated user) ── */
router.get('/my', auth, async (req, res) => {
  try {
    const listings = await Listing.find({ owner: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, data: listings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/listings/all  (admin) ── */
router.get('/all', auth, adminOnly, async (req, res) => {
  try {
    const listings = await Listing.find({})
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: listings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/listings/:id  (public) ── */
router.get('/:id', async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id).populate('owner', 'name email phone');
    if (!listing) return res.status(404).json({ success: false, error: 'Listing not found' });
    res.json({ success: true, data: listing });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/listings ── */
router.post('/', auth, async (req, res) => {
  try {
    const { name, listingType, pricePerDay, salePrice } = req.body;
    if (!name || !listingType)
      return res.status(400).json({ success: false, error: 'name and listingType are required' });
    if ((listingType === 'rent' || listingType === 'both') && !pricePerDay)
      return res.status(400).json({ success: false, error: 'pricePerDay required for rental listings' });
    if ((listingType === 'sell' || listingType === 'both') && !salePrice)
      return res.status(400).json({ success: false, error: 'salePrice required for sale listings' });

    const listing = await Listing.create({
      ...req.body,
      owner:     req.user._id,
      ownerName: req.user.name,
      status:    'pending',
    });

    // Notify the user that their listing was submitted
    await notify(req.user._id, {
      title:   '📋 Listing Submitted',
      message: `Your listing "${name}" has been submitted for admin review. You'll be notified once it's reviewed.`,
      type:    'listing',
      link:    'my-listings',
    });

    // ── Notify all admins ── NEW
    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map(a => notify(a._id, {
      title:   '📋 New Listing Submitted',
      message: `${req.user.name} submitted "${name}" (${listingType}) for review`,
      type:    'listing',
      link:    'listings',
      meta:    { listingId: listing._id },
    })));

    res.status(201).json({ success: true, data: listing });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/listings/:id ── */
router.patch('/:id', auth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, error: 'Listing not found' });
    const isOwner = String(listing.owner) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) return res.status(403).json({ success: false, error: 'Forbidden' });
    if (isOwner && !isAdmin && listing.status !== 'pending')
      return res.status(400).json({ success: false, error: 'Cannot edit a listing that has already been reviewed' });
    const { status, adminNote, reviewedBy, reviewedAt, owner, ...safeFields } = req.body;
    Object.assign(listing, safeFields);
    await listing.save();
    res.json({ success: true, data: listing });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── DELETE /api/listings/:id ── */
router.delete('/:id', auth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, error: 'Listing not found' });
    const isOwner = String(listing.owner) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) return res.status(403).json({ success: false, error: 'Forbidden' });
    await listing.deleteOne();
    res.json({ success: true, data: { message: 'Listing deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/listings/:id/review  (admin) ── */
router.patch('/:id/review', auth, adminOnly, async (req, res) => {
  try {
    const { decision, adminNote = '' } = req.body;
    if (!['approved', 'rejected'].includes(decision))
      return res.status(400).json({ success: false, error: "decision must be 'approved' or 'rejected'" });

    const listing = await Listing.findById(req.params.id).populate('owner', 'name email');
    if (!listing) return res.status(404).json({ success: false, error: 'Listing not found' });
    if (listing.status !== 'pending')
      return res.status(400).json({ success: false, error: 'Listing already reviewed' });

    listing.status     = decision;
    listing.adminNote  = adminNote;
    listing.reviewedAt = new Date();
    listing.reviewedBy = req.user._id;
    await listing.save();

    if (decision === 'approved') {
      await notify(listing.owner._id, {
        title:   '🎉 Listing Approved!',
        message: `Your listing "${listing.name}" has been approved and is now live on the marketplace!`,
        type:    'listing',
        link:    'marketplace',
        meta:    { listingId: listing._id },
      });
    } else {
      await notify(listing.owner._id, {
        title:   '❌ Listing Rejected',
        message: `Your listing "${listing.name}" was rejected.${adminNote ? ' Reason: ' + adminNote : ''} You can edit and resubmit.`,
        type:    'listing',
        link:    'my-listings',
        meta:    { listingId: listing._id },
      });
    }

    res.json({ success: true, data: listing });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;