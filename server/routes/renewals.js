const express = require('express');
const auth = require('../middleware/auth');
const Subscription = require('../models/Subscription');
const { daysRemaining, nextRenewalDate } = require('../utils/calculations');
const activity = require('../services/activity');
const ReminderPreferences = require('../models/ReminderPreferences');
const { createReminder } = require('../services/reminderJobs');
const withTransaction = require('../utils/withTransaction');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id, status: 'Active', isFreeTrial: false }).sort({ nextRenewalDate: 1 });
  const renewals = subscriptions.map((item) => ({ ...item.toObject(), daysRemaining: daysRemaining(item.nextRenewalDate) }));
  res.json({ renewals });
});

router.patch('/:id/confirm', async (req, res) => {
  const subscription = await withTransaction(async (session) => {
    const record = await Subscription.findOne({ _id: req.params.id, userId: req.user._id, status: 'Active', isFreeTrial: false }).session(session);
    if (!record) return null;
    const previousDate = record.nextRenewalDate;
    record.nextRenewalDate = nextRenewalDate(record.nextRenewalDate, record.billingCycle);
    await record.save({ session });
    await activity(req.user._id, record._id, 'renewed', `${record.serviceName} renewal confirmed`, { nextRenewalDate: previousDate }, { nextRenewalDate: record.nextRenewalDate }, session);
    return record;
  });
  if (!subscription) return res.status(404).json({ message: 'Subscription not found' });
  res.json({ subscription });
});

router.post('/generate-notifications', async (req, res) => {
  const preferences = await ReminderPreferences.findOne({ userId: req.user._id }) || { daysBefore: [7, 3, 1, 0], customDays: [], inAppEnabled: true, emailEnabled: false };
  if (!preferences.inAppEnabled && !preferences.emailEnabled) return res.json({ processed: 0 });
  const offsets = [...new Set([...(preferences.daysBefore || []), ...(preferences.customDays || [])])];
  const subscriptions = await Subscription.find({ userId: req.user._id, status: 'Active' });
  let processed = 0;
  for (const item of subscriptions) {
    const trial = item.isFreeTrial;
    if (trial && ['Cancelled', 'Converted to Paid'].includes(item.trialStatus)) continue;
    const days = daysRemaining(trial ? item.trialEndDate : item.nextRenewalDate);
    if (offsets.includes(days)) {
      await createReminder(req.user, item, trial ? 'trial' : 'renewal', days, preferences);
      processed++;
    }
  }
  res.json({ processed });
});

module.exports = router;
