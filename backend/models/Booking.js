const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  vehicle:     { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  vehicleName: { type: String, required: true },
  startDate:   { type: Date,   required: true },
  endDate:     { type: Date,   required: true },
  totalAmount: { type: Number, default: 0 },
  status: {
    type:    String,
    enum:    ['pending', 'approved', 'paid', 'active', 'completed', 'cancelled'],
    default: 'pending',
  },
  adminNote:   { type: String, default: '' }, // optional note from admin on rejection etc.
}, { timestamps: true });

module.exports = mongoose.model('Booking', bookingSchema);