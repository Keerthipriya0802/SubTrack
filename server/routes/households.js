const express = require('express');
const crypto = require('node:crypto');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Household = require('../models/Household');
const HouseholdInvitation = require('../models/HouseholdInvitation');
const HouseholdSubscription = require('../models/HouseholdSubscription');
const { sendEmail } = require('../services/email');
const { monthlyEquivalent } = require('../utils/calculations');
const withTransaction = require('../utils/withTransaction');
const router = express.Router();
router.use(auth);

const memberFilter = (userId) => ({ members: { $elemMatch: { userId } } });
const getMemberHousehold = (userId) => Household.findOne(memberFilter(userId)).populate('members.userId', 'name');

router.get('/', async (req, res) => {
  const household = await getMemberHousehold(req.user._id);
  if (!household) return res.json({ household: null, subscriptions: [], summary: null });
  const subscriptions = await HouseholdSubscription.find({ householdId: household._id, status: 'Active' })
    .populate('responsibleMemberId', 'name')
    .sort({ nextRenewalDate: 1 });
  const monthly = subscriptions.reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const members = household.members.map((member) => ({
    userId: member.userId._id,
    name: member.userId.name,
    role: member.role
  }));
  const pendingInvitations = household.ownerId.equals(req.user._id)
    ? await HouseholdInvitation.find({ householdId: household._id, acceptedAt: null, expiresAt: { $gt: new Date() } }, 'email expiresAt')
    : [];
  res.json({
    household: { id: household._id, name: household.name, ownerId: household.ownerId, monthlyBudget: household.monthlyBudget, members, pendingInvitations },
    subscriptions,
    summary: { monthlySpending: monthly, yearlySpending: monthly * 12, remaining: household.monthlyBudget - monthly, utilization: household.monthlyBudget > 0 ? monthly / household.monthlyBudget * 100 : 0 }
  });
});

router.post('/', async (req, res) => {
  if (!req.body.name || !String(req.body.name).trim()) return res.status(400).json({ message: 'Household name is required' });
  if (req.body.monthlyBudget != null && (!Number.isFinite(Number(req.body.monthlyBudget)) || Number(req.body.monthlyBudget) < 0)) return res.status(400).json({ message: 'Enter a valid household budget' });
  if (await Household.findOne(memberFilter(req.user._id))) return res.status(409).json({ message: 'You already belong to a household' });
  const household = await Household.create({
    name: String(req.body.name).trim(),
    ownerId: req.user._id,
    monthlyBudget: Number(req.body.monthlyBudget || 0),
    members: [{ userId: req.user._id, role: 'owner' }]
  });
  res.status(201).json({ household: { id: household._id, name: household.name, monthlyBudget: household.monthlyBudget } });
});

router.post('/invite', async (req, res) => {
  const household = await Household.findOne({ ownerId: req.user._id, ...memberFilter(req.user._id) });
  if (!household) return res.status(403).json({ message: 'Only the household owner can invite members' });
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  if (email === req.user.email) return res.status(400).json({ message: 'You cannot invite yourself' });
  const invitee = await User.findOne({ email });
  if (invitee && await Household.findOne({ ...memberFilter(invitee._id) })) return res.status(409).json({ message: 'This user already belongs to a household' });
  const rawToken = crypto.randomBytes(32).toString('hex');
  await HouseholdInvitation.create({
    householdId: household._id,
    email,
    tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
    invitedBy: req.user._id,
    expiresAt: new Date(Date.now() + 7 * 86400000)
  });
  const inviteUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/household?invite=${rawToken}`;
  let emailSent = false;
  try {
    const result = await sendEmail(email, `Invitation to join ${household.name} on SubTrack`, `You have been invited to join ${household.name}. Sign in to SubTrack and open this link to accept: ${inviteUrl}`);
    emailSent = result.sent;
  } catch (error) {
    console.error('Household invitation email failed:', error.message);
  }
  res.status(201).json({ message: emailSent ? 'Invitation email sent' : 'Invitation created. Copy and share the invitation link.', inviteUrl, emailSent });
});

router.post('/accept', async (req, res) => {
  const token = String(req.body.token || '');
  if (!token) return res.status(400).json({ message: 'Invitation token is required' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const invitation = await HouseholdInvitation.findOne({ tokenHash, acceptedAt: null, expiresAt: { $gt: new Date() } });
  if (!invitation) return res.status(404).json({ message: 'Invitation is invalid or expired' });
  if (invitation.email !== req.user.email.toLowerCase()) return res.status(403).json({ message: 'Sign in with the invited email address to accept' });
  if (await Household.findOne(memberFilter(req.user._id))) return res.status(409).json({ message: 'You already belong to a household' });
  const household = await withTransaction(async (session) => {
    const currentInvitation = await HouseholdInvitation.findOne({ _id: invitation._id, acceptedAt: null, expiresAt: { $gt: new Date() } }).session(session);
    if (!currentInvitation || currentInvitation.email !== req.user.email.toLowerCase()) return null;
    const currentHousehold = await Household.findById(currentInvitation.householdId).session(session);
    if (!currentHousehold) return null;
    if (currentHousehold.members.some((member) => member.userId.equals(req.user._id))) {
      currentInvitation.acceptedAt = new Date();
      await currentInvitation.save({ session });
      return currentHousehold;
    }
    currentHousehold.members.push({ userId: req.user._id, role: 'member' });
    await currentHousehold.save({ session });
    currentInvitation.acceptedAt = new Date();
    await currentInvitation.save({ session });
    return currentHousehold;
  });
  if (!household) return res.status(404).json({ message: 'Invitation or household no longer exists' });
  res.json({ message: `Joined ${household.name}`, householdId: household._id });
});

router.post('/subscriptions', async (req, res) => {
  const household = await Household.findOne(memberFilter(req.user._id));
  if (!household) return res.status(404).json({ message: 'Create or join a household first' });
  const { serviceName, amount, currency = 'INR', billingCycle, nextRenewalDate, responsibleMemberId } = req.body;
  if (!serviceName || amount == null || String(amount).trim() === '' || !Number.isFinite(Number(amount)) || Number(amount) < 0 || !billingCycle || !nextRenewalDate) return res.status(400).json({ message: 'Service name, valid amount, billing cycle, and renewal date are required' });
  const responsibleId = responsibleMemberId || req.user._id;
  if (!household.members.some((member) => member.userId.equals(responsibleId))) return res.status(403).json({ message: 'Responsible person must be a household member' });
  const subscription = await HouseholdSubscription.create({
    householdId: household._id,
    addedBy: req.user._id,
    responsibleMemberId: responsibleId,
    serviceName: String(serviceName).trim(),
    amount: Number(amount),
    currency,
    billingCycle,
    nextRenewalDate
  });
  res.status(201).json({ subscription });
});

router.delete('/subscriptions/:id', async (req, res) => {
  const household = await Household.findOne(memberFilter(req.user._id));
  if (!household) return res.status(404).json({ message: 'Household not found' });
  const subscription = await HouseholdSubscription.findOne({ _id: req.params.id, householdId: household._id });
  if (!subscription) return res.status(404).json({ message: 'Household subscription not found' });
  if (!household.ownerId.equals(req.user._id) && !subscription.addedBy.equals(req.user._id)) return res.status(403).json({ message: 'You can only remove subscriptions you added' });
  await subscription.deleteOne();
  res.json({ message: 'Household subscription removed' });
});

router.put('/budget', async (req, res) => {
  const monthlyBudget = Number(req.body.monthlyBudget);
  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0) return res.status(400).json({ message: 'Enter a valid household budget' });
  const household = await Household.findOne({ ownerId: req.user._id, ...memberFilter(req.user._id) });
  if (!household) return res.status(403).json({ message: 'Only the household owner can update the budget' });
  household.monthlyBudget = monthlyBudget;
  await household.save();
  res.json({ monthlyBudget });
});

module.exports = router;
