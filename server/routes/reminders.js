const express = require('express');
const auth = require('../middleware/auth');
const ReminderPreferences = require('../models/ReminderPreferences');
const Subscription = require('../models/Subscription');
const Notification = require('../models/Notification');
const { daysRemaining } = require('../utils/calculations');
const router = express.Router();
router.use(auth);

router.get('/preferences', async (req, res) => {
  const preferences = await ReminderPreferences.findOneAndUpdate(
    { userId: req.user._id },
    { $setOnInsert: { userId: req.user._id } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  res.json({ preferences });
});

router.put('/preferences', async (req, res) => {
  const { daysBefore, customDays, inAppEnabled, emailEnabled, calendarEnabled } = req.body;
  const validDays = (value) => Array.isArray(value) && value.every((day) => Number.isInteger(day) && day >= 0 && day <= 365);
  if (!validDays(daysBefore) || !validDays(customDays) || daysBefore.length > 10 || customDays.length > 10) {
    return res.status(400).json({ message: 'Reminder days must be whole numbers from 0 to 365 (maximum 10 each)' });
  }
  const preferences = await ReminderPreferences.findOneAndUpdate(
    { userId: req.user._id },
    { daysBefore: [...new Set(daysBefore)], customDays: [...new Set(customDays)], inAppEnabled: Boolean(inAppEnabled), emailEnabled: Boolean(emailEnabled), calendarEnabled: Boolean(calendarEnabled) },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ preferences });
});

router.get('/history', async (req, res) => {
  const reminders = await Notification.find({ userId: req.user._id, dedupeKey: { $exists: true } })
    .populate('subscriptionId', 'serviceName')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ reminders });
});

router.get('/calendar.ics', async (req, res) => {
  const preferences = await ReminderPreferences.findOne({ userId: req.user._id });
  if (preferences && !preferences.calendarEnabled) return res.status(403).json({ message: 'Calendar reminders are disabled in your preferences' });
  const subscriptions = await Subscription.find({ userId: req.user._id, status: 'Active' }).sort({ nextRenewalDate: 1 });
  const escapeIcs = (value) => String(value).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const events = subscriptions.map((item) => {
    const isTrial = item.isFreeTrial && item.trialEndDate;
    const date = new Date(isTrial ? item.trialEndDate : item.nextRenewalDate);
    const dateText = `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}`;
    const label = isTrial ? 'trial ends' : 'renewal';
    const amount = isTrial ? item.paidPlanAmount : item.amount;
    const cycle = isTrial ? item.billingCycleAfterTrial : item.billingCycle;
    return `BEGIN:VEVENT\r\nUID:${item._id}@subtrack\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}\r\nDTSTART;VALUE=DATE:${dateText}\r\nSUMMARY:${escapeIcs(`${item.serviceName} ${label}`)}\r\nDESCRIPTION:${escapeIcs(`${isTrial ? 'Possible charge after trial' : 'Renewal amount'}: ${amount} ${item.currency} per ${cycle}`)}\r\nEND:VEVENT`;
  });
  res.type('text/calendar').attachment('subtrack-renewals.ics').send(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SubTrack//Renewals//EN\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`);
});

module.exports = router;
