const express = require('express');
const auth = require('../middleware/auth');
const Subscription = require('../models/Subscription');
const Notification = require('../models/Notification');
const PriceHistory = require('../models/PriceHistory');
const SubscriptionHistory = require('../models/SubscriptionHistory');
const { monthlyEquivalent, daysRemaining, budgetUtilization } = require('../utils/calculations');
const { spendingSummary } = require('../utils/spending');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id }).sort({ nextRenewalDate: 1 });
  const active = subscriptions.filter((item) => item.status === 'Active');
  const [priceHistory, subscriptionHistory, notifications] = await Promise.all([
    PriceHistory.find({ userId: req.user._id }).populate('subscriptionId', 'serviceName').sort({ changedAt: -1 }).limit(50),
    SubscriptionHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(300),
    Notification.countDocuments({ userId: req.user._id, isRead: false, $or: [{ channels: 'in-app' }, { channels: { $exists: false } }] })
  ]);
  const spending = spendingSummary(subscriptions, priceHistory, req.user, new Date(), subscriptionHistory);
  const monthlySpending = spending.currentMonthly;
  const categoryMap = {};
  active.filter((item) => !item.isFreeTrial).forEach((item) => {
    categoryMap[item.category] = (categoryMap[item.category] || 0) + monthlyEquivalent(item);
  });
  const categories = ['Entertainment', 'Education', 'Productivity', 'Shopping', 'Software', 'Others'];
  const renewals = subscriptions
    .filter((item) => item.status === 'Active' && !item.isFreeTrial)
    .map((item) => ({ ...item.toObject(), daysRemaining: daysRemaining(item.nextRenewalDate) }))
    .filter((item) => item.daysRemaining >= -365)
    .slice(0, 5);
  const trials = subscriptions.filter((item) => item.isFreeTrial && !['Cancelled', 'Converted to Paid'].includes(item.trialStatus))
    .map((item) => ({ ...item.toObject(), daysRemaining: daysRemaining(item.trialEndDate) }))
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
  res.json({
    summary: {
      totalSubscriptions: subscriptions.length,
      activeSubscriptions: active.length,
      monthlySpending,
      yearlySpending: monthlySpending * 12,
      upcomingRenewals: subscriptions.filter((item) => item.status === 'Active' && !item.isFreeTrial && daysRemaining(item.nextRenewalDate) >= 0).length,
      unusedSubscriptions: subscriptions.filter((item) => ['Rarely Used', 'Not Used'].includes(item.usageStatus)).length,
      activeTrials: trials.length,
      trialsExpiringSoon: trials.filter((item) => item.daysRemaining >= 0 && item.daysRemaining <= 7).length
    },
    monthlyTrend: spending.trend,
    categorySpending: categories.map((name) => ({ name, value: Math.round(categoryMap[name] || 0) })),
    upcomingRenewals: renewals,
    activeSubscriptions: active.slice(0, 8),
    trials: trials.slice(0, 5),
    recentPriceChanges: priceHistory.slice(0, 5),
    spendingInsights: spending.insights,
    budget: {
      limit: req.user.monthlyBudget,
      spending: monthlySpending,
      remaining: req.user.monthlyBudget - monthlySpending,
      utilization: budgetUtilization(monthlySpending, req.user.monthlyBudget)
    },
    comparison: { previousMonth: spending.previousMonthly, percentageChange: spending.percentChange, priceChangeImpact: spending.currentMonthPriceDelta },
    unreadNotifications: notifications
  });
});

module.exports = router;
