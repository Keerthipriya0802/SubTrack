const express = require('express');
const auth = require('../middleware/auth');
const Subscription = require('../models/Subscription');
const activity = require('../services/activity');
const { daysRemaining, nextRenewalDate } = require('../utils/calculations');
const PriceHistory = require('../models/PriceHistory');
const { monthlyEquivalent } = require('../utils/calculations');
const withTransaction = require('../utils/withTransaction');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const trials = await Subscription.find({
    userId: req.user._id,
    $or: [{ isFreeTrial: true }, { trialStatus: 'Converted to Paid' }]
  }).sort({ trialEndDate: 1 });
  res.json({ trials: trials.map((trial) => {
    const days = daysRemaining(trial.trialEndDate);
    const trialStatus = trial.trialStatus === 'Converted to Paid' || trial.trialStatus === 'Cancelled'
      ? trial.trialStatus
      : days < 0 ? 'Trial Expired' : days <= 7 ? 'Expiring Soon' : 'Active Trial';
    return { ...trial.toObject(), trialStatus, daysRemaining: days };
  }) });
});

router.patch('/:id/convert', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id, isFreeTrial: true }).session(session);
    if (!record || record.trialStatus === 'Cancelled') return null;
    const previous = { amount: record.amount, billingCycle: record.billingCycle, status: record.status, isFreeTrial: record.isFreeTrial, nextRenewalDate: record.nextRenewalDate };
    const previousAmount = Number(record.amount);
    const previousBillingCycle = record.billingCycle;
    record.amount = record.paidPlanAmount;
    record.billingCycle = record.billingCycleAfterTrial;
    record.status = 'Active';
    record.isFreeTrial = false;
    record.trialStatus = 'Converted to Paid';
    if (daysRemaining(record.trialEndDate) < 0) {
      let renewal = new Date(record.trialEndDate);
      do { renewal = nextRenewalDate(renewal, record.billingCycle); } while (daysRemaining(renewal) < 0);
      record.nextRenewalDate = renewal;
    } else {
      record.nextRenewalDate = record.trialEndDate;
    }
    await record.save({ session });
    if (previousAmount !== Number(record.amount)) {
      const difference = Number(record.amount) - previousAmount;
      const monthlyDifference = monthlyEquivalent(record) - monthlyEquivalent({ amount: previousAmount, billingCycle: previousBillingCycle });
      await PriceHistory.create([{
        userId: req.user._id,
        subscriptionId: record._id,
        previousAmount,
        newAmount: Number(record.amount),
        difference,
        percentageChange: previousAmount === 0 ? null : difference / previousAmount * 100,
        monthlyDifference,
        annualDifference: monthlyDifference * 12,
        currency: record.currency,
        previousBillingCycle,
        billingCycle: record.billingCycle
      }], { session });
    }
    await activity(req.user._id, record._id, 'trial_converted', `${record.serviceName} trial marked as converted to paid`, previous, { amount: record.amount, billingCycle: record.billingCycle, status: record.status, isFreeTrial: false, nextRenewalDate: record.nextRenewalDate }, session);
    if (previous.billingCycle !== record.billingCycle) {
      await activity(req.user._id, record._id, 'billing_cycle_changed', `${record.serviceName} billing cycle changed after trial conversion`, { billingCycle: previous.billingCycle, amount: previousAmount }, { billingCycle: record.billingCycle, amount: record.amount }, session);
    }
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Trial not found or already cancelled' });
  res.json({ subscription });
});

router.patch('/:id/cancel', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id, isFreeTrial: true }).session(session);
    if (!record) return null;
    const previous = { status: record.status, trialStatus: record.trialStatus };
    record.trialStatus = 'Cancelled';
    record.status = 'Cancelled';
    await record.save({ session });
    await activity(req.user._id, record._id, 'trial_marked_cancelled', `${record.serviceName} trial marked cancelled in SubTrack (external service not cancelled)`, previous, { status: record.status, trialStatus: record.trialStatus }, session);
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Trial not found' });
  res.json({ subscription, message: 'Trial marked as cancelled in SubTrack. This does not cancel the external service.' });
});

module.exports = router;
