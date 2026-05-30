const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  // Who wrote it
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reviewerName: { type: String, required: true },

  // What is being reviewed
  targetType: { type: String, enum: ['vehicle', 'listing', 'user'], required: true },
  targetId:   { type: mongoose.Schema.Types.ObjectId, required: true },
  targetName: { type: String, default: '' },

  // Linked booking/order for verification
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  orderId:   { type: mongoose.Schema.Types.ObjectId, ref: 'MarketplaceOrder' },

  rating:  { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '', trim: true, maxlength: 1000 },
}, { timestamps: true });

// One review per reviewer per target
reviewSchema.index({ reviewer: 1, targetType: 1, targetId: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);