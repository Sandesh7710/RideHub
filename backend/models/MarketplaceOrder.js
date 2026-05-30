const mongoose = require('mongoose');

const marketplaceOrderSchema = new mongoose.Schema({
  listing:     { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  listingName: { type: String, required: true },
  buyer:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  seller:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  orderType:   { type: String, enum: ['rent', 'sell'], required: true },

  // For rent
  startDate:   { type: Date },
  endDate:     { type: Date },
  rentalDays:  { type: Number, default: 0 },

  totalAmount: { type: Number, required: true },

  // Payment — always eSewa now
  paymentMethod:      { type: String, enum: ['esewa'], default: 'esewa' },
  esewaTransactionId: { type: String, default: '' },  
  esewaRefId:         { type: String, default: '' },  
  status: {
    type: String,
    enum: ['pending', 'approved', 'awaiting_payment', 'paid', 'active', 'completed', 'cancelled', 'rejected'],
    default: 'pending',
  },

  adminNote:   { type: String, default: '' },
  buyerNote:   { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('MarketplaceOrder', marketplaceOrderSchema);