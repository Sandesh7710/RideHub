/**
 * /api/chats
 *
 * GET  /api/chats             – list all chats for current user (with unread count)
 * POST /api/chats/start       – start or find a chat between two users
 * GET  /api/chats/users       – list users available to chat with
 * GET  /api/chats/:id/messages – get messages in a chat
 * POST /api/chats/:id/messages – send a message
 * PATCH /api/chats/:id/read   – mark all messages as read
 */

const express = require('express');
const mongoose = require('mongoose');
const Chat  = require('../models/Chat');
const User  = require('../models/User');
const auth  = require('../middleware/auth');
const router = express.Router();

/* ── helpers ── */
const toId = (x) => String(x._id || x);

/* attach "other" participant and unread count to each chat for the caller */
const formatChat = (chat, callerId) => {
  const other = chat.participants.find(p => toId(p) !== String(callerId));
  const unread = chat.messages.filter(
    m => toId(m.sender) !== String(callerId) && !m.read
  ).length;
  return {
    _id:           chat._id,
    other,
    lastMessage:   chat.lastMessage,
    lastMessageAt: chat.lastMessageAt,
    lastSender:    chat.lastSender,
    unread,
  };
};

/* ── GET /api/chats ── */
router.get('/', auth, async (req, res) => {
  try {
    const chats = await Chat.find({ participants: req.user._id })
      .populate('participants', 'name email role')
      .sort({ lastMessageAt: -1 });

    const data = chats.map(c => formatChat(c, req.user._id));
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/chats/users ──
   Returns who the current user can start a chat with:
   - Admins see all regular users
   - Users see all admins + any peer user they already have a chat with
*/
router.get('/users', auth, async (req, res) => {
  try {
    let users;
    if (req.user.role === 'admin') {
      users = await User.find({ role: 'user', _id: { $ne: req.user._id } })
        .select('name email role createdAt')
        .sort({ name: 1 });
    } else {
      const admins = await User.find({ role: 'admin' })
        .select('name email role createdAt');

      const existingChats = await Chat.find({ participants: req.user._id })
        .populate('participants', 'name email role createdAt');

      const peerIds = new Set();
      existingChats.forEach(chat => {
        chat.participants.forEach(p => {
          if (toId(p) !== String(req.user._id) && p.role === 'user') {
            peerIds.add(toId(p));
          }
        });
      });

      let peerUsers = [];
      if (peerIds.size > 0) {
        peerUsers = await User.find({ _id: { $in: [...peerIds] } })
          .select('name email role createdAt');
      }

      users = [...admins, ...peerUsers];
    }

    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/chats/start ── */
router.post('/start', auth, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ success: false, error: 'userId required' });

    const other = await User.findById(userId).select('name email role');
    if (!other) return res.status(404).json({ success: false, error: 'User not found' });

    // Find or create
    let chat = await Chat.findOne({
      participants: { $all: [req.user._id, userId], $size: 2 },
    }).populate('participants', 'name email role');

    if (!chat) {
      chat = await Chat.create({ participants: [req.user._id, userId] });
      chat = await Chat.findById(chat._id).populate('participants', 'name email role');
    }

    res.json({ success: true, data: chat });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── GET /api/chats/:id/messages ── */
router.get('/:id/messages', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id)
      .populate('participants', 'name email role')
      .populate('messages.sender', 'name email role');

    if (!chat) return res.status(404).json({ success: false, error: 'Chat not found' });

    const isMember = chat.participants.some(p => toId(p) === String(req.user._id));
    if (!isMember) return res.status(403).json({ success: false, error: 'Forbidden' });

    res.json({ success: true, data: { messages: chat.messages, participants: chat.participants } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── POST /api/chats/:id/messages ── */
router.post('/:id/messages', auth, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ success: false, error: 'content required' });

    const chat = await Chat.findById(req.params.id)
      .populate('participants', 'name email role');

    if (!chat) return res.status(404).json({ success: false, error: 'Chat not found' });

    const isMember = chat.participants.some(p => toId(p) === String(req.user._id));
    if (!isMember) return res.status(403).json({ success: false, error: 'Forbidden' });

    const msg = {
      sender:  req.user._id,
      content: content.trim(),
      read:    false,
    };

    chat.messages.push(msg);
    chat.lastMessage   = content.trim().slice(0, 120);
    chat.lastMessageAt = new Date();
    chat.lastSender    = req.user._id;
    await chat.save();

    // Return the saved message (last one) populated
    const saved = await Chat.findById(chat._id)
      .populate('messages.sender', 'name email role');
    const savedMsg = saved.messages[saved.messages.length - 1];

    res.status(201).json({ success: true, data: savedMsg });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/* ── PATCH /api/chats/:id/read ── */
router.patch('/:id/read', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat) return res.status(404).json({ success: false, error: 'Chat not found' });

    const isMember = chat.participants.some(p => toId(p) === String(req.user._id));
    if (!isMember) return res.status(403).json({ success: false, error: 'Forbidden' });

    chat.messages.forEach(m => {
      if (toId(m.sender) !== String(req.user._id)) m.read = true;
    });
    await chat.save();

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;