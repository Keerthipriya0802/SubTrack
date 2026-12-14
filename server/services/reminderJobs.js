const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const ReminderPreferences = require('../models/ReminderPreferences');
const User = require('../models/User');
const { daysRemaining, monthlyEquivalent } = require('../utils/calculations');
const { sendEmail } = require('./email');
const { createNotification, dateKey, eventKey } = require('./notifications');

async function createReminder(user, subscription, kind, days, preferences) {
  const date = kind === 'trial' ? subscription.trialEndDate : subscription.nextRenewalDate;
  const dateKeyValue = dateKey(date);
  const dateLabel = new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dedupeKey = eventKey(subscription._id, kind, dateKeyValue, days);
  const type = kind === 'trial' ? 'Free trial expiring' : days === 0 ? 'Renewal due today' : 'Upcoming renewal';
  const title = kind === 'trial'
    ? 'Free trial expiring'
    : days === 0 ? 'Renewal due today' : 'Upcoming renewal';
  const message = kind === 'trial'
    ? `Your ${subscription.serviceName} free trial ends on ${dateLabel} (${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}). You may be charged ${subscription.paidPlanAmount} ${subscription.currency} per ${subscription.billingCycleAfterTrial?.toLowerCase()} after it ends.`
    : `${subscription.serviceName} renews on ${dateLabel} (${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}) for ${subscription.amount} ${subscription.currency}.`;
  if (!preferences.inAppEnabled && !preferences.emailEnabled) return;
  const notification = await createNotification({
    userId: user._id,
    subscriptionId: subscription._id,
    type,
    title,
    message,
    scheduledDate: date,
    dedupeKey,
    channels: [preferences.inAppEnabled && 'in-app', preferences.emailEnabled && 'email'].filter(Boolean)
  });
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
  const users = await User.find({}, '_id email monthlyBudget').lean();
  for (const user of users) {
    const preferences = await ReminderPreferences.findOne({ userId: user._id }) || { daysBefore: [7, 3, 1, 0], customDays: [], inAppEnabled: true, emailEnabled: false };
    if (!preferences.inAppEnabled && !preferences.emailEnabled) continue;
    const offsets = [...new Set([...(preferences.daysBefore || []), ...(preferences.customDays || [])])];
    const subscriptions = await Subscription.find(
      { userId: user._id, status: 'Active' },
      '_id serviceName amount currency billingCycle nextRenewalDate isFreeTrial trialStatus trialEndDate paidPlanAmount billingCycleAfterTrial usageStatus'
    ).lean();
    for (const subscription of subscriptions) {
      if (subscription.isFreeTrial) {
        if (['Cancelled', 'Converted to Paid'].includes(subscription.trialStatus) || !subscription.trialEndDate) continue;
        const remaining = daysRemaining(subscription.trialEndDate);
        const trialOffsets = offsets.filter((value) => [7, 3, 1, 0].includes(value));
        if (trialOffsets.includes(remaining)) await createReminder(user, subscription, 'trial', remaining, preferences);
      } else {
        const remaining = daysRemaining(subscription.nextRenewalDate);
        if (offsets.includes(remaining)) await createReminder(user, subscription, 'renewal', remaining, preferences);
        if (remaining < 0) {
          const dateKeyValue = dateKey(subscription.nextRenewalDate);
          await createNotification({
            userId: user._id,
            subscriptionId: subscription._id,
            type: 'Overdue renewal',
            title: 'Overdue renewal',
            message: `${subscription.serviceName} renewal is overdue. The renewal date was ${new Date(subscription.nextRenewalDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.`,
            scheduledDate: subscription.nextRenewalDate,
            dedupeKey: eventKey(subscription._id, 'overdue', dateKeyValue),
            channels: preferences.inAppEnabled ? ['in-app'] : []
          });
        }
      }

      if (['Rarely Used', 'Not Used'].includes(subscription.usageStatus)) {
        await createNotification({
          userId: user._id,
          subscriptionId: subscription._id,
          type: 'Unused subscription',
          title: 'Unused subscription',
          message: `${subscription.serviceName} is marked ${subscription.usageStatus.toLowerCase()} and may be worth reviewing.`,
          scheduledDate: new Date(),
          dedupeKey: eventKey(subscription._id, 'unused', subscription.usageStatus),
          channels: preferences.inAppEnabled ? ['in-app'] : []
        });
      }
    }

    if (preferences.inAppEnabled && user.monthlyBudget > 0) {
      const activeSubscriptions = subscriptions.filter((subscription) => !subscription.isFreeTrial);
      const monthlySpending = activeSubscriptions.reduce((sum, subscription) => sum + monthlyEquivalent(subscription), 0);
      const utilization = monthlySpending / user.monthlyBudget;
      const now = new Date();
      const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
      if (utilization > 1) {
        await createNotification({
          userId: user._id,
          type: 'Budget exceeded',
          title: 'Budget exceeded',
          message: `Monthly subscription spending of ${monthlySpending.toFixed(2)} exceeds your budget of ${user.monthlyBudget.toFixed(2)}.`,
          scheduledDate: now,
          dedupeKey: eventKey(user._id, 'budget-exceeded', monthKey),
          channels: ['in-app']
        });
      } else if (utilization >= 0.8) {
        await createNotification({
          userId: user._id,
          type: 'Budget warning',
          title: 'Budget warning',
          message: `Monthly subscription spending has reached ${Math.round(utilization * 100)}% of your ${user.monthlyBudget.toFixed(2)} budget.`,
          scheduledDate: now,
          dedupeKey: eventKey(user._id, 'budget-warning', monthKey),
          channels: ['in-app']
        });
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
