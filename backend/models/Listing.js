const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ownerName: { type: String, required: true },

  // Vehicle details
  name:         { type: String, required: true, trim: true },
  type:         { type: String, enum: ['car', 'bike', 'scooter'], default: 'car' },
  description:  { type: String, default: '' },
  image:        { type: String, default: '' },
  fuel:         { type: String, default: 'Petrol' },
  seats:        { type: Number, default: 4 },
  year:         { type: Number, default: new Date().getFullYear() },
  brand:        { type: String, default: '' },
  mileage:      { type: String, default: '' }, // e.g. "12,000 km"

  // Listing mode
  listingType:  { type: String, enum: ['rent', 'sell', 'both'], required: true },

  // Pricing
  pricePerDay:  { type: Number, default: 0 },   // for rent
  pricePerHour: { type: Number, default: 0 },   // for rent
  salePrice:    { type: Number, default: 0 },   // for sell

  // Admin workflow
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  adminNote: { type: String, default: '' },
  reviewedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('Listing', listingSchema);