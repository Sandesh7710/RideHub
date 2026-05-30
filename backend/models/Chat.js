const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content:  { type: String, required: true, trim: true },
  read:     { type: Boolean, default: false },
}, { timestamps: true });

const chatSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  messages:     [messageSchema],
  lastMessage:  { type: String, default: '' },
  lastMessageAt:{ type: Date,   default: Date.now },
  lastSender:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
chatSchema.index({ participants: 1 });

module.exports = mongoose.model('Chat', chatSchema);