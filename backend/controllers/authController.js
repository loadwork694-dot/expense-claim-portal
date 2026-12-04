const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { z } = require('zod');
const { sendPasswordResetEmail } = require('../services/emailService');
const Company = require('../models/Company');

const credentialsSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').transform((email) => email.toLowerCase()),
  password: z.string().min(1, 'Password is required')
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  companyCode: z.string().trim().min(6).max(24).transform((code) => code.toUpperCase()),
  role: z.enum(['Employee', 'Manager', 'Accounts']).optional().default('Employee')
});

const createAuthResponse = (user, company) => {
  const role = user.role === 'Accountant' ? 'Accounts' : user.role;
  const token = jwt.sign(
    {
      id: user._id,
      role,
      name: user.name,
      department: user.department || 'General'
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role,
      companyId: company._id,
      companyName: company.name,
      department: user.department || 'General',
      isActive: user.isActive !== false
    }
  };
};

exports.register = async (req, res) => {
  const validation = registerSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ message: validation.error.issues[0].message });
  }

  try {
    const { name, email, password, role, companyCode } = validation.data;
    const company = await Company.findOne({ code: companyCode });
    if (!company) {
      return res.status(400).json({ message: 'Enter a valid company code from your company Admin.' });
    }
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      name,
      email,
      password: hashedPassword,
      companyId: company._id,
      department: 'General',
      role: 'Employee',
      requestedRole: role,
      isActive: false
    });

    return res.status(202).json({
      message: `Your signup request has been sent to ${company.name}'s Admin. You can log in after it is approved.`
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    console.error('Registration failed:', error);
    return res.status(500).json({ message: 'Unable to create your account right now.' });
  }
};

exports.login = async (req, res) => {
  const validation = credentialsSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ message: validation.error.issues[0].message });
  }

  try {
    const { email, password } = validation.data;
    const user = await User.findOne({ email });

    if (!user || user.isActive === false || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    const company = await Company.findById(user.companyId);
    if (!company) {
      return res.status(401).json({ message: 'This account is not linked to an active company.' });
    }

    return res.status(200).json({
      message: 'Login successful.',
      ...createAuthResponse(user, company)
    });
  } catch (error) {
    console.error('Login failed:', error);
    return res.status(500).json({ message: 'Unable to log in right now.' });
  }
};

exports.createAuthResponse = createAuthResponse;

exports.requestPasswordReset = async (req, res) => {
  const parsed = z.object({
    email: z.string().trim().email('Enter a valid email address').transform((email) => email.toLowerCase())
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }

  const genericMessage = 'If an active account exists for that email, a password reset link will be sent.';
  try {
    const user = await User.findOne({ email: parsed.data.email, isActive: true });
    if (!user) {
      return res.status(202).json({ message: genericMessage });
    }

    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    try {
      await sendPasswordResetEmail(user, token);
    } catch (error) {
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpires = undefined;
      await user.save();
      console.error('Password reset email failed:', error);
      return res.status(503).json({ message: 'Password reset email is temporarily unavailable. Please try again later.' });
    }

    return res.status(202).json({ message: genericMessage });
  } catch (error) {
    console.error('Password reset request failed:', error);
    return res.status(500).json({ message: 'Unable to request a password reset right now.' });
  }
};

exports.resetPassword = async (req, res) => {
  const parsed = z.object({
    token: z.string().regex(/^[a-f0-9]{64}$/, 'This reset link is invalid or expired.'),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128)
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
      isActive: true
    }).select('+passwordResetTokenHash +passwordResetExpires');
    if (!user) {
      return res.status(400).json({ message: 'This reset link is invalid or expired. Request a new one.' });
    }

    user.password = await bcrypt.hash(parsed.data.password, 10);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    return res.json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    console.error('Password reset failed:', error);
    return res.status(500).json({ message: 'Unable to reset the password right now.' });
  }
};
