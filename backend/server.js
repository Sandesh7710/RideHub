const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ── Skip ngrok browser warning ──────────────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('ngrok-skip-browser-warning', 'true');
  next();
});

// ── Routes ──────────────────────────────────────────────────────────────────
const authRoutes        = require('./routes/auth');
const adminRoutes       = require('./routes/admin');
const bookingRoutes     = require('./routes/bookings');
const vehicleRoutes     = require('./routes/vehicles');
const paymentRoutes     = require('./routes/payments');
const notifRoutes       = require('./routes/notifications');
const listingRoutes     = require('./routes/Listings');
const marketplaceRoutes = require('./routes/marketplace-orders');
const chatRoutes        = require('./routes/chats');
const reviewRoutes      = require('./routes/reviews');

app.use('/api/auth',               authRoutes);
app.use('/api/admin',              adminRoutes);
app.use('/api/bookings',           bookingRoutes);
app.use('/api/vehicles',           vehicleRoutes);
app.use('/api/payments',           paymentRoutes);
app.use('/api/notifications',      notifRoutes);
app.use('/api/listings',           listingRoutes);
app.use('/api/marketplace-orders', marketplaceRoutes);
app.use('/api/chats',              chatRoutes);
app.use('/api/reviews',            reviewRoutes);

// ── DB + Listen ──────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(process.env.PORT || 5000, () =>
      console.log(`Server running on port ${process.env.PORT || 5000}`)
    );
  })
  .catch(err => { console.error('MongoDB error:', err); process.exit(1); });