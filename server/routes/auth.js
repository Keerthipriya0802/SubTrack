const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { randomInt } = require('node:crypto');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const auth = require('../middleware/auth');
const { sendEmail } = require('../services/email');
const router = express.Router();

const tokenFor = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, monthlyBudget: user.monthlyBudget, currency: user.currency });
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const verificationFields = '+emailVerificationCode +emailVerificationExpiresAt +emailVerificationAttempts +emailVerificationSentAt +emailVerificationWindowStartedAt +emailVerificationSendCount +pendingEmail';
const demoEmail = 'user@gmail.com';

function demoSubscriptions() {
  const now = new Date();
  const dateInDays = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return [
    { serviceName: 'StreamBox', category: 'Entertainment', amount: 499, billingCycle: 'Monthly', nextRenewalDate: dateInDays(4), usageStatus: 'Frequently Used' },
    { serviceName: 'Cloud Storage', category: 'Productivity', amount: 1299, billingCycle: 'Yearly', nextRenewalDate: dateInDays(18), usageStatus: 'Frequently Used' },
    { serviceName: 'Design Pro', category: 'Software', amount: 0, billingCycle: 'Monthly', nextRenewalDate: dateInDays(5), isFreeTrial: true, trialStartDate: dateInDays(-5), trialEndDate: dateInDays(5), paidPlanAmount: 899, billingCycleAfterTrial: 'Monthly', autoRenewalEnabled: true, trialStatus: 'Expiring Soon' },
    { serviceName: 'Language Learning', category: 'Education', amount: 299, billingCycle: 'Monthly', nextRenewalDate: dateInDays(11), status: 'Paused', usageStatus: 'Rarely Used' },
    { serviceName: 'Music Plus', category: 'Entertainment', amount: 149, billingCycle: 'Monthly', nextRenewalDate: dateInDays(23), status: 'Cancelled', usageStatus: 'Not Used' }
  ].map((item) => ({
    userId: null,
    ...item,
    isDemoData: true,
    currency: 'INR',
    startDate: dateInDays(-60),
    paymentMethod: 'UPI',
    status: item.status || 'Active',
    usageStatus: item.usageStatus || 'Occasionally Used',
    notes: 'Sample data created by SubTrack demo login.'
  }));
}

async function createAndSendVerification(user, targetEmail, { enforceLimits = false } = {}) {
  const now = new Date();
  const oneDay = 24 * 60 * 60 * 1000;
  const windowStart = user.emailVerificationWindowStartedAt;
  if (enforceLimits && user.emailVerificationSentAt && now - user.emailVerificationSentAt < 60 * 1000) {
    return { status: 429, message: 'Please wait a minute before requesting another code' };
  }
  if (enforceLimits && windowStart && now - windowStart < oneDay && user.emailVerificationSendCount >= 5) {
    return { status: 429, message: 'You have reached the daily code limit. Try again tomorrow' };
  }

  const code = String(randomInt(100000, 1000000));
  user.emailVerificationCode = await bcrypt.hash(code, 10);
  user.emailVerificationExpiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  user.emailVerificationAttempts = 0;
  user.emailVerificationSentAt = now;
  if (!windowStart || now - windowStart >= oneDay) {
    user.emailVerificationWindowStartedAt = now;
    user.emailVerificationSendCount = 1;
  } else {
    user.emailVerificationSendCount += 1;
  }
  await user.save();

  try {
    const delivery = await sendEmail(
      targetEmail,
      'Your SubTrack verification code',
      `Your SubTrack email verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`
    );
    if (!delivery.sent) return { status: 503, message: 'Email delivery is not configured. Please try again later' };
  } catch (error) {
    console.error('Email verification delivery failed:', error.message);
    return { status: 502, message: 'Could not send the verification email. Please try again later' };
  }
  return { status: 200 };
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!name || !normalizedEmail || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (!emailPattern.test(normalizedEmail)) return res.status(400).json({ message: 'Enter a valid email address' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    const existing = await User.findOne({ $or: [{ email: normalizedEmail }, { pendingEmail: normalizedEmail }] });
    if (existing?.isEmailVerified === false) return res.status(409).json({ message: 'This email is awaiting verification. Request a new code to continue', verificationRequired: true, email: normalizedEmail });
    if (existing) return res.status(409).json({ message: 'Email is already registered' });
    const user = await User.create({ name, email: normalizedEmail, password, isEmailVerified: false });
    const result = await createAndSendVerification(user, normalizedEmail);
    if (result.status !== 200) return res.status(result.status).json({ message: result.message, verificationRequired: true, email: normalizedEmail });
    res.status(201).json({ verificationRequired: true, email: normalizedEmail, message: 'Verification code sent' });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.post('/demo-login', async (req, res) => {
  if (process.env.NODE_ENV === 'production' || process.env.DEMO_LOGIN_ENABLED !== 'true') {
    return res.status(404).json({ message: 'Demo login is unavailable' });
  }
  try {
    let user = await User.findOne({ email: demoEmail }).select('+password');
    if (user && !user.isDemoAccount) {
      return res.status(409).json({ message: 'The demo email is already used by another account. No changes were made' });
    }
    if (!user) {
      user = await User.create({
        name: 'SubTrack Demo',
        email: demoEmail,
        password: 'user',
        isEmailVerified: true,
        isDemoAccount: true,
        monthlyBudget: 5000,
        currency: 'INR'
      });
    } else {
      user.password = 'user';
      user.isEmailVerified = true;
      user.monthlyBudget = 5000;
      user.currency = 'INR';
      await user.save();
    }

    if (!await Subscription.exists({ userId: user._id, isDemoData: true })) {
      const sampleData = demoSubscriptions().map((subscription) => ({ ...subscription, userId: user._id }));
      await Subscription.insertMany(sampleData);
    }
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Demo account setup conflicted with an existing email. No account data was overwritten' });
    console.error('Demo account setup failed:', error.message);
    res.status(500).json({ message: 'Could not set up demo account' });
  }
});

router.post('/verify-email', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const code = String(req.body.code || '').trim();
    if (!emailPattern.test(email) || !/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Enter a valid email address and 6-digit code' });

    const user = await User.findOne({ pendingEmail: email }).select(verificationFields)
      || await User.findOne({ email, isEmailVerified: false }).select(verificationFields);
    if (!user || !user.emailVerificationCode) return res.status(400).json({ message: 'No verification request found. Request a new code' });
    if (user.emailVerificationExpiresAt <= new Date()) return res.status(400).json({ message: 'This code has expired. Request a new one' });
    if (user.emailVerificationAttempts >= 5) return res.status(429).json({ message: 'Too many incorrect codes. Request a new one' });

    const matches = await bcrypt.compare(code, user.emailVerificationCode);
    if (!matches) {
      user.emailVerificationAttempts += 1;
      await user.save();
      const attemptsLeft = Math.max(0, 5 - user.emailVerificationAttempts);
      return res.status(400).json({ message: `Incorrect code. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining` });
    }

    if (user.pendingEmail) user.email = user.pendingEmail;
    user.pendingEmail = undefined;
    user.isEmailVerified = true;
    user.emailVerificationCode = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.emailVerificationAttempts = 0;
    user.emailVerificationSentAt = undefined;
    user.emailVerificationWindowStartedAt = undefined;
    user.emailVerificationSendCount = 0;
    await user.save();
    res.json({ token: tokenFor(user), user: publicUser(user), message: 'Email verified successfully' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That email address is already in use' });
    res.status(400).json({ message: error.message });
  }
});

router.post('/resend-verification', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!emailPattern.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  const user = await User.findOne({ pendingEmail: email }).select(verificationFields)
    || await User.findOne({ email, isEmailVerified: false }).select(verificationFields);
  if (!user) return res.status(404).json({ message: 'No email verification is pending for this address' });
  const targetEmail = user.pendingEmail || user.email;
  const result = await createAndSendVerification(user, targetEmail, { enforceLimits: true });
  if (result.status !== 200) return res.status(result.status).json({ message: result.message });
  res.json({ message: 'A new verification code was sent' });
});

router.post('/email-verification/request', auth, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!emailPattern.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  if (email === req.user.email.toLowerCase()) return res.status(400).json({ message: 'This is already your verified email address' });
  if (await User.exists({ _id: { $ne: req.user._id }, $or: [{ email }, { pendingEmail: email }] })) return res.status(409).json({ message: 'That email address is already in use' });
  const user = await User.findById(req.user._id).select(verificationFields);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const now = new Date();
  if (user.emailVerificationSentAt && now - user.emailVerificationSentAt < 60 * 1000) return res.status(429).json({ message: 'Please wait a minute before requesting another code' });
  if (user.emailVerificationWindowStartedAt && now - user.emailVerificationWindowStartedAt < 24 * 60 * 60 * 1000 && user.emailVerificationSendCount >= 5) {
    return res.status(429).json({ message: 'You have reached the daily code limit. Try again tomorrow' });
  }
  user.pendingEmail = email;
  const result = await createAndSendVerification(user, email, { enforceLimits: true });
  if (result.status !== 200) return res.status(result.status).json({
    message: result.message,
    ...(result.status >= 500 ? { verificationRequired: true, email } : {})
  });
  res.json({ message: 'Verification code sent to the new email address', email });
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) return res.status(401).json({ message: 'Invalid email or password' });
    if (user.isDemoAccount && (process.env.NODE_ENV === 'production' || process.env.DEMO_LOGIN_ENABLED !== 'true')) return res.status(401).json({ message: 'Invalid email or password' });
    if (user.isEmailVerified === false) return res.status(403).json({ message: 'Verify your email address before signing in' });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/profile', auth, async (req, res) => {
  const { name, email, currency } = req.body;
  if (email && email.toLowerCase() !== req.user.email.toLowerCase()) return res.status(400).json({ message: 'Verify a new email address before changing it' });
  if (name) req.user.name = name;
  if (currency) req.user.currency = currency;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

router.put('/change-password', auth, async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) return res.status(400).json({ message: 'Current password is incorrect' });
  if (!req.body.newPassword || req.body.newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
  user.password = req.body.newPassword;
  await user.save();
  res.json({ message: 'Password changed successfully' });
});

module.exports = router;
