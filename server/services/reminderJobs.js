const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const ReminderPreferences = require('../models/ReminderPreferences');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { daysRemaining } = require('../utils/calculations');
const { sendEmail } = require('./email');

async function createReminder(user, subscription, kind, days, preferences) {
  const date = kind === 'trial' ? subscription.trialEndDate : subscription.nextRenewalDate;
  const dateKey = new Date(date).toISOString().slice(0, 10);
  const dateLabel = new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dedupeKey = `${subscription._id}:${kind}:${dateKey}:${days}`;
  const type = kind === 'trial' ? 'Trial expiring' : days === 0 ? 'Renewal due today' : 'Upcoming renewal';
  const message = kind === 'trial'
    ? `Your ${subscription.serviceName} free trial ends on ${dateLabel} (${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}). You may be charged ${subscription.paidPlanAmount} ${subscription.currency} per ${subscription.billingCycleAfterTrial?.toLowerCase()} after it ends.`
    : `${subscription.serviceName} renews on ${dateLabel} (${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}) for ${subscription.amount} ${subscription.currency}.`;
  const notification = await Notification.findOneAndUpdate(
    { dedupeKey },
    {
      $set: { channels: [preferences.inAppEnabled && 'in-app', preferences.emailEnabled && 'email'].filter(Boolean) },
      $setOnInsert: { userId: user._id, subscriptionId: subscription._id, type, message, scheduledDate: date, dedupeKey }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  if (preferences.emailEnabled && !notification.emailSent) {
    try {
      const result = await sendEmail(user.email, kind === 'trial' ? `Free trial ending: ${subscription.serviceName}` : `Renewal reminder: ${subscription.serviceName}`, message);
      if (result.sent) {
        notification.emailSent = true;
        await notification.save();
      }
    } catch (error) {
      console.error(`Reminder email failed for ${user.email}:`, error.message);
    }
  }
}

async function processReminders() {
  const users = await User.find({}, '_id email');
  for (const user of users) {
    const preferences = await ReminderPreferences.findOne({ userId: user._id }) || { daysBefore: [7, 3, 1, 0], customDays: [], inAppEnabled: true, emailEnabled: false };
    if (!preferences.inAppEnabled && !preferences.emailEnabled) continue;
    const offsets = [...new Set([...(preferences.daysBefore || []), ...(preferences.customDays || [])])];
    const subscriptions = await Subscription.find({ userId: user._id, status: 'Active' });
    for (const subscription of subscriptions) {
      if (subscription.isFreeTrial) {
        if (['Cancelled', 'Converted to Paid'].includes(subscription.trialStatus) || !subscription.trialEndDate) continue;
        const remaining = daysRemaining(subscription.trialEndDate);
        const trialOffsets = offsets.filter((value) => [7, 3, 1, 0].includes(value));
        if (trialOffsets.includes(remaining)) await createReminder(user, subscription, 'trial', remaining, preferences);
      } else {
        const remaining = daysRemaining(subscription.nextRenewalDate);
        if (offsets.includes(remaining)) await createReminder(user, subscription, 'renewal', remaining, preferences);
      }
    }
  }
}

function startReminderJobs() {
  cron.schedule('0 9 * * *', () => {
    processReminders().catch((error) => console.error('Scheduled reminder processing failed:', error));
  });
  processReminders().catch((error) => console.error('Initial reminder processing failed:', error));
}

module.exports = { startReminderJobs, processReminders, createReminder };
