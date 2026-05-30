const Notification = require('../models/Notification');
const notify = async (userId, { title, message, type = 'general', link = '', meta = {} }) => {
  try {
    await Notification.create({ user: userId, title, message, type, link, meta });
  } catch (err) {
    console.error('[notify] Failed:', err.message);
  }
};

module.exports = notify;