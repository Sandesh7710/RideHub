const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  type:         { type: String, enum: ['car', 'bike', 'scooter'], default: 'car' },
  pricePerDay:  { type: Number, required: true, min: 0 },
  pricePerHour: { type: Number, default: 0 },
  image:        { type: String, default: '' },
  description:  { type: String, default: '' },
  fuel:         { type: String, default: 'Petrol' },
  seats:        { type: Number, default: 4 },
  status:       { type: String, enum: ['active', 'inactive', 'maintenance'], default: 'active' },
}, { timestamps: true });

module.exports = mongoose.model('Vehicle', vehicleSchema);