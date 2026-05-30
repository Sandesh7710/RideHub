require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('./models/User');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  /* ── Admin ── */
  const ADMIN_EMAIL = 'admin@ridehub.com';
  const ADMIN_PASS  = 'Admin@1234';

  let admin = await User.findOne({ email: ADMIN_EMAIL });
  if (admin) {
    console.log('ℹAdmin already exists →', ADMIN_EMAIL);
  } else {
    await User.create({ name: 'RideHub Admin', email: ADMIN_EMAIL, password: ADMIN_PASS, role: 'admin' });
    console.log('Admin created →', ADMIN_EMAIL, '| password:', ADMIN_PASS);
  }

  /* ── User ── */
  const USER_EMAIL = 'user@ridehub.com';
  const USER_PASS  = 'User@1234';

  let user = await User.findOne({ email: USER_EMAIL });
  if (user) {
    console.log('User already exists →', USER_EMAIL);
  } else {
    await User.create({ name: 'Test User', email: USER_EMAIL, password: USER_PASS, role: 'user' });
    console.log('User created →', USER_EMAIL, '| password:', USER_PASS);
  }

  await mongoose.disconnect();
  console.log('\nSeed complete!');
  console.log('   Admin →  email: admin@ridehub.com  |  password: Admin@1234');
  console.log('   User  →  email: user@ridehub.com   |  password: User@1234');
  process.exit(0);
}

seed().catch((err) => {
  console.error(' Seed failed:', err);
  process.exit(1);
});