require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

const normalizeEmail = (value, fallback) => {
  const email = (value || fallback || '').toLowerCase().trim();
  return email;
};

const seedUsers = async () => {
  const mongoUri = process.env.MONGODB_URI;
  const jwtSecret = process.env.JWT_SECRET;

  if (!mongoUri || !jwtSecret) {
    console.error('Missing MONGODB_URI or JWT_SECRET in environment.');
    process.exit(1);
  }

  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL, '');
  const demoEmail = normalizeEmail(process.env.DEMO_EMAIL, '');
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const demoPassword = process.env.SEED_DEMO_PASSWORD;

  if (!adminEmail || !demoEmail) {
    console.error('Missing ADMIN_EMAIL or DEMO_EMAIL.');
    process.exit(1);
  }

  if (!adminPassword || !demoPassword) {
    console.error(
      'Missing SEED_ADMIN_PASSWORD or SEED_DEMO_PASSWORD. Set both in .env (see .env.example).'
    );
    process.exit(1);
  }

  await mongoose.connect(mongoUri.trim());

  try {
    const adminUser = new User({
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });

    const demoUser = new User({
      email: demoEmail,
      password: demoPassword,
      role: 'demo',
    });

    await User.findOneAndDelete({ email: adminEmail });
    await User.findOneAndDelete({ email: demoEmail });
    await adminUser.save();
    await demoUser.save();

    console.log('Users seeded successfully.');
    console.log(`Admin: ${adminEmail}`);
    console.log(`Demo: ${demoEmail}`);
  } finally {
    await mongoose.connection.close();
  }
};

seedUsers().catch((error) => {
  console.error('Failed to seed users:', error.message);
  process.exit(1);
});
