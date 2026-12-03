const express = require('express');
const { z } = require('zod');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');
const { encryptBankDetails, decryptBankDetails } = require('../services/bankDetailsService');

const router = express.Router();
const bankDetailsSchema = z.object({
  bankName: z.string().trim().min(2).max(100),
  accountTitle: z.string().trim().min(2).max(100),
  accountNumber: z.string().trim().max(64).default(''),
  iban: z.string().trim().toUpperCase().max(34).default('')
}).refine((details) => details.accountNumber || details.iban, {
  message: 'Enter an account number or an IBAN.'
});

router.use(protect, authorize('Employee'));

router.get('/bank-details', async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('+bankDetailsEncrypted');
    if (!user) {
      return res.status(404).json({ message: 'Employee account not found.' });
    }
    return res.json({
      bankDetails: user.bankDetailsEncrypted
        ? decryptBankDetails(user.bankDetailsEncrypted)
        : { bankName: '', accountTitle: '', accountNumber: '', iban: '' }
    });
  } catch (error) {
    console.error('Bank details load failed:', error);
    return res.status(503).json({ message: error.message || 'Unable to load payout details.' });
  }
});

router.put('/bank-details', async (req, res) => {
  const parsed = bankDetailsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }
  try {
    const encrypted = encryptBankDetails(parsed.data);
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { bankDetailsEncrypted: encrypted } },
      { new: true }
    ).select('+bankDetailsEncrypted');
    if (!user) {
      return res.status(404).json({ message: 'Employee account not found.' });
    }
    return res.json({ bankDetails: parsed.data });
  } catch (error) {
    console.error('Bank details save failed:', error);
    return res.status(503).json({ message: error.message || 'Unable to save payout details.' });
  }
});

module.exports = router;
