const express = require('express');
const Subscription = require('../models/Subscription');
const PriceHistory = require('../models/PriceHistory');
const auth = require('../middleware/auth');
const activity = require('../services/activity');
const { sendEmail } = require('../services/email');
const { monthlyEquivalent } = require('../utils/calculations');
const User = require('../models/User');
const ReminderPreferences = require('../models/ReminderPreferences');
const withTransaction = require('../utils/withTransaction');
const { createNotification, eventKey, dateKey } = require('../services/notifications');
const router = express.Router();
router.use(auth);

const editableFields = [
  'serviceName', 'category', 'amount', 'currency', 'billingCycle', 'startDate',
  'nextRenewalDate', 'paymentMethod', 'status', 'usageStatus', 'isMarkedForReview',
  'isFreeTrial', 'trialStartDate', 'trialEndDate', 'paidPlanAmount',
  'billingCycleAfterTrial', 'autoRenewalEnabled', 'trialStatus', 'notes'
];
const pickEditable = (body) => Object.fromEntries(editableFields
  .filter((key) => Object.prototype.hasOwnProperty.call(body, key))
  .map((key) => [key, body[key]]));
const snapshot = (doc, fields) => Object.fromEntries(fields.map((key) => [key, doc[key]]));
const isValidTrial = (data) => {
  if (!data.isFreeTrial) return true;
  const amount = Number(data.paidPlanAmount);
  const start = new Date(data.trialStartDate);
  const end = new Date(data.trialEndDate);
  return Boolean(
    data.trialStartDate && data.trialEndDate &&
    String(data.paidPlanAmount ?? '').trim() !== '' &&
    Number.isFinite(amount) && amount >= 0 &&
    Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end >= start &&
    data.billingCycleAfterTrial
  );
};
const sameValue = (key, first, second) => {
  if (['startDate', 'nextRenewalDate', 'trialStartDate', 'trialEndDate'].includes(key)) {
    if (!first || !second) return !first && !second;
    return new Date(first).getTime() === new Date(second).getTime();
  }
  if (['amount', 'paidPlanAmount'].includes(key)) {
    if (first == null || first === '') return second == null || second === '';
    if (second == null || second === '') return false;
    return Number(first) === Number(second);
  }
  return String(first ?? '') === String(second ?? '');
};

router.get('/', async (req, res) => {
  const { search, category, billingCycle, status, sort } = req.query;
  const filter = { userId: req.user._id };
  if (search) filter.serviceName = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) filter.category = category;
  if (billingCycle) filter.billingCycle = billingCycle;
  if (status) filter.status = status;
  let query = Subscription.find(filter);
  if (sort === 'priceDesc') query = query.sort({ amount: -1 });
  else if (sort === 'priceAsc') query = query.sort({ amount: 1 });
  else if (sort === 'renewal') query = query.sort({ nextRenewalDate: 1 });
  else query = query.sort({ createdAt: -1 });
  res.json({ subscriptions: await query });
});

router.post('/', async (req, res) => {
  try {
    const data = pickEditable(req.body);
    if (!isValidTrial(data)) return res.status(400).json({ message: 'Trial start/end dates, paid plan amount, and post-trial billing cycle are required' });
    if (data.isFreeTrial) data.trialStatus = 'Active Trial';
    const subscription = await withTransaction(async (session) => {
      const [created] = await Subscription.create([{ ...data, userId: req.user._id }], { session });
      await activity(req.user._id, created._id, 'created', `${created.serviceName} subscription created`, null, snapshot(created, editableFields), session);
      return created;
    });
    res.status(201).json({ subscription });
  } catch (error) { res.status(400).json({ message: error.message }); }
});

router.get('/:id', async (req, res) => {
  const subscription = await Subscription.findOne({ _id: req.params.id, userId: req.user._id });
  if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
  res.json({ subscription });
});

router.put('/:id', async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ _id: req.params.id, userId: req.user._id });
    if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
    const changes = pickEditable(req.body);
    const candidate = { ...subscription.toObject(), ...changes };
    if (!isValidTrial(candidate)) return res.status(400).json({ message: 'Trial start/end dates, paid plan amount, and post-trial billing cycle are required' });
    const changedKeys = Object.keys(changes).filter((key) => !sameValue(key, subscription[key], changes[key]));
    if (changedKeys.length === 0) return res.json({ subscription });
    const previousValues = snapshot(subscription, changedKeys);
    const oldAmount = Number(subscription.amount);
    const oldBillingCycle = subscription.billingCycle;
    let priceEmail = null;
    await withTransaction(async (session) => {
      subscription.$session(session);
      Object.assign(subscription, changes);
      await subscription.save({ session });
      const newValues = snapshot(subscription, changedKeys);
      if (changedKeys.includes('amount') && oldAmount !== Number(subscription.amount)) {
        const difference = Number(subscription.amount) - oldAmount;
        const monthlyDifference = monthlyEquivalent({ amount: Number(subscription.amount), billingCycle: oldBillingCycle }) - monthlyEquivalent({ amount: oldAmount, billingCycle: oldBillingCycle });
        const [history] = await PriceHistory.create([{
          userId: req.user._id, subscriptionId: subscription._id,
          previousAmount: oldAmount, newAmount: Number(subscription.amount),
          difference, percentageChange: oldAmount === 0 ? null : difference / oldAmount * 100,
          monthlyDifference, annualDifference: monthlyDifference * 12,
          currency: subscription.currency, previousBillingCycle: oldBillingCycle, billingCycle: subscription.billingCycle
        }], { session });
        await activity(req.user._id, subscription._id, 'price_changed', `${subscription.serviceName} price ${difference > 0 ? 'increased' : 'decreased'} by ${Math.abs(difference).toFixed(2)}`, { amount: oldAmount }, { amount: Number(subscription.amount), priceHistoryId: history._id }, session);
        priceEmail = { serviceName: subscription.serviceName, amount: Number(subscription.amount), currency: subscription.currency, monthlyDifference };
      }
      if (changedKeys.includes('nextRenewalDate')) {
        await activity(req.user._id, subscription._id, 'renewal_date_changed', `${subscription.serviceName} renewal date changed`, { nextRenewalDate: previousValues.nextRenewalDate }, { nextRenewalDate: subscription.nextRenewalDate }, session);
      }
      if (changedKeys.includes('billingCycle')) {
        await activity(req.user._id, subscription._id, 'billing_cycle_changed', `${subscription.serviceName} billing cycle changed`, { billingCycle: oldBillingCycle, amount: Number(subscription.amount) }, { billingCycle: subscription.billingCycle, amount: Number(subscription.amount) }, session);
      }
      if (changedKeys.includes('status')) {
        const status = subscription.status.toLowerCase();
        const action = status === 'active' ? (previousValues.status === 'Paused' ? 'resumed' : 'status_changed') : status;
        await activity(req.user._id, subscription._id, action, `${subscription.serviceName} ${status}`, { status: previousValues.status }, { status: subscription.status }, session);
      }
      if (changedKeys.includes('usageStatus')) {
        await activity(req.user._id, subscription._id, 'usage_changed', `${subscription.serviceName} usage status changed`, { usageStatus: previousValues.usageStatus }, { usageStatus: subscription.usageStatus }, session);
      }
      if (changedKeys.includes('isMarkedForReview')) {
        await activity(req.user._id, subscription._id, 'review_changed', `${subscription.serviceName} ${subscription.isMarkedForReview ? 'marked for' : 'removed from'} review`, { isMarkedForReview: previousValues.isMarkedForReview }, { isMarkedForReview: subscription.isMarkedForReview }, session);
      }
      const otherChanges = changedKeys.filter((key) => !['amount', 'billingCycle', 'nextRenewalDate', 'status', 'usageStatus', 'isMarkedForReview'].includes(key));
      if (otherChanges.length) await activity(req.user._id, subscription._id, 'updated', `${subscription.serviceName} subscription updated`, Object.fromEntries(otherChanges.map((key) => [key, previousValues[key]])), Object.fromEntries(otherChanges.map((key) => [key, newValues[key]])), session);
    });
    if (priceEmail) {
      const [user, preferences] = await Promise.all([
        User.findById(req.user._id),
        ReminderPreferences.findOne({ userId: req.user._id })
      ]);
      if (preferences?.emailEnabled) {
        sendEmail(user.email, `Price change: ${priceEmail.serviceName}`, `${priceEmail.serviceName} changed to ${priceEmail.amount} ${priceEmail.currency}. Monthly impact: ${priceEmail.monthlyDifference.toFixed(2)} ${priceEmail.currency}.`).catch((error) => console.error('Price alert email failed:', error.message));
      }
    }
    if (changedKeys.includes('amount') && oldAmount < Number(subscription.amount)) {
      await createNotification({
        userId: req.user._id,
        subscriptionId: subscription._id,
        type: 'Price increase',
        title: 'Subscription price increased',
        message: `${subscription.serviceName} increased from ${oldAmount} ${subscription.currency} to ${subscription.amount} ${subscription.currency}.`,
        scheduledDate: new Date(),
        dedupeKey: eventKey(subscription._id, 'price-increase', dateKey(new Date()), Number(subscription.amount)),
        channels: ['in-app']
      });
    }
    if (changedKeys.includes('usageStatus') && ['Rarely Used', 'Not Used'].includes(subscription.usageStatus)) {
      await createNotification({
        userId: req.user._id,
        subscriptionId: subscription._id,
        type: 'Unused subscription',
        title: 'Subscription may be unused',
        message: `${subscription.serviceName} is marked ${subscription.usageStatus.toLowerCase()} and may be worth reviewing.`,
        scheduledDate: new Date(),
        dedupeKey: eventKey(subscription._id, 'unused', subscription.usageStatus),
        channels: ['in-app']
      });
    }
    res.json({ subscription });
  } catch (error) { res.status(400).json({ message: error.message }); }
});

router.delete('/:id', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
    if (!record) return null;
    await activity(req.user._id, record._id, 'deleted', `${record.serviceName} subscription removed`, snapshot(record, [...editableFields, 'createdAt']), null, session);
    await record.deleteOne({ session });
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
  res.json({ message: 'Subscription deleted' });
});

router.patch('/:id/review', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
    if (!record) return null;
    const previous = record.isMarkedForReview;
    record.isMarkedForReview = Boolean(req.body.isMarkedForReview);
    await record.save({ session });
    if (previous !== record.isMarkedForReview) await activity(req.user._id, record._id, 'review_changed', `${record.serviceName} ${record.isMarkedForReview ? 'marked for' : 'removed from'} review`, { isMarkedForReview: previous }, { isMarkedForReview: record.isMarkedForReview }, session);
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
  res.json({ subscription });
});

router.patch('/:id/usage', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
    if (!record) return null;
    const previous = record.usageStatus;
    record.usageStatus = req.body.usageStatus;
    await record.save({ session });
    if (previous !== record.usageStatus) await activity(req.user._id, record._id, 'usage_changed', `${record.serviceName} usage status changed`, { usageStatus: previous }, { usageStatus: record.usageStatus }, session);
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
  res.json({ subscription });
});

module.exports = router;
