const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const Company = require('../models/Company');
const User = require('../models/User');
const Category = require('../models/Category');
const { protect, authorize } = require('../middleware/authMiddleware');
const { createAuthResponse } = require('../controllers/authController');
const { ensureStarterCategories } = require('../services/companyService');

const router = express.Router();
const companyRegistrationSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  adminName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128)
});
const companyUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120)
});

router.post('/register', async (req, res) => {
  const parsed = companyRegistrationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }

  let company;
  try {
    const { companyName, adminName, email, password } = parsed.data;
    if (await User.exists({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    company = await Company.create({
      name: companyName,
      code: crypto.randomBytes(6).toString('hex').toUpperCase()
    });
    const user = await User.create({
      companyId: company._id,
      name: adminName,
      email,
      password: await bcrypt.hash(password, 10),
      role: 'Admin',
      department: 'Administration',
      isActive: true
    });
    await ensureStarterCategories(company._id);
    return res.status(201).json({
      message: 'Company registered successfully.',
      ...createAuthResponse(user, company)
    });
  } catch (error) {
    if (company) {
      try {
        await Promise.all([
          User.deleteMany({ companyId: company._id }),
          Category.deleteMany({ companyId: company._id }),
          Company.deleteOne({ _id: company._id })
        ]);
      } catch (cleanupError) {
        console.error('Company registration cleanup failed:', cleanupError);
      }
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A company or account with these details already exists.' });
    }
    console.error('Company registration failed:', error);
    return res.status(500).json({ message: 'Unable to register the company right now.' });
  }
});

router.use(protect);

router.get('/me', authorize('Admin'), async (req, res) => {
  try {
    const company = await Company.findById(req.user.companyId).select('name code');
    if (!company) {
      return res.status(404).json({ message: 'Company not found.' });
    }
    return res.json({ name: company.name, code: company.code });
  } catch (error) {
    console.error('Company settings load failed:', error);
    return res.status(500).json({ message: 'Unable to load company settings.' });
  }
});

router.patch('/me', authorize('Admin'), async (req, res) => {
  const parsed = companyUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }
  try {
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { $set: { name: parsed.data.name } },
      { new: true, runValidators: true }
    ).select('name code');
    if (!company) {
      return res.status(404).json({ message: 'Company not found.' });
    }
    return res.json({ name: company.name, code: company.code });
  } catch (error) {
    console.error('Company settings update failed:', error);
    return res.status(500).json({ message: 'Unable to update company settings.' });
  }
});

module.exports = router;
