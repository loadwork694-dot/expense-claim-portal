const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const Category = require('./models/Category');
const User = require('./models/User');
const {
  migrateLegacyCompanyData,
  ensureTenantCategoryIndex
} = require('./services/companyService');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

// Middleware
app.use(express.json());
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin))
}));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/company', require('./routes/companyRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/claims', require('./routes/claimRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

// MongoDB Connection & Server Start
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ledger-expensesnap';

if (!process.env.JWT_SECRET) {
  console.error('❌ JWT_SECRET must be configured before starting the server');
  process.exit(1);
}

mongoose.connect(MONGO_URI)
  .then(async () => {
    const bootstrapAdminConfigured = Boolean(
      process.env.ADMIN_NAME && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD
    );
    const legacyCompany = await migrateLegacyCompanyData(bootstrapAdminConfigured);
    await ensureTenantCategoryIndex();
    await Category.updateMany(
      { isActive: { $exists: false } },
      { $set: { isActive: true } }
    );
    await User.updateMany(
      { isActive: { $exists: false } },
      { $set: { isActive: true } }
    );
    await User.updateMany(
      { department: { $in: [null, ''] } },
      { $set: { department: 'General' } }
    );
    await User.updateMany(
      { role: 'Accountant' },
      { $set: { role: 'Accounts' } }
    );
    await User.collection.updateMany(
      { manager: { $exists: true } },
      { $unset: { manager: 1 } }
    );

    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (bootstrapAdminConfigured && legacyCompany) {
      const email = ADMIN_EMAIL.trim().toLowerCase();
      const existingAdmin = await User.findOne({ email, companyId: legacyCompany._id });
      if (!existingAdmin) {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
          throw new Error('ADMIN_EMAIL already belongs to a different company.');
        }
        await User.create({
          companyId: legacyCompany._id,
          name: ADMIN_NAME,
          email,
          password: await bcrypt.hash(ADMIN_PASSWORD, 10),
          role: 'Admin',
          department: 'Administration'
        });
        console.log('Initial admin account created from environment configuration');
      }
    } else if (!(await User.exists({ role: 'Admin', isActive: true }))) {
      console.warn('No active company Admin exists. Register a company at /company-signup.');
    }

    console.log('✅ Connected to MongoDB successfully');
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ Server initialization failed:', err.message);
  });

// Test Route
app.get('/', (req, res) => {
  res.json({ message: 'Ledger ExpenseSnap Backend is running successfully!' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'Receipt files must be smaller than 5 MB.' });
  }
  if (typeof error.message === 'string' && error.message.startsWith('Receipt must be')) {
    return res.status(400).json({ message: error.message });
  }

  return next(error);
});