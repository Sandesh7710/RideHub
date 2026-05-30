const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  booking:       { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  amount:        { type: Number, required: true },
  description:   { type: String, default: '' },

  // Payment method — now always 'esewa'
  paymentMethod: { type: String, enum: ['esewa', 'cash', 'qr', 'card', 'bank'], default: 'esewa' },

  // eSewa specific fields
  transactionId: { type: String, default: '' },  // our UUID sent to eSewa
  esewaRefId:    { type: String, default: '' },  // eSewa's own reference ID
  status: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending',
  },

  // Admin rental approval AFTER verifying eSewa payment
  rentalApproval: { type: String, enum: ['pending', 'approved', 'declined'], default: 'pending' },
  adminNote:      { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);