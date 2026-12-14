const express = require('express');
const auth = require('../middleware/auth');
const Subscription = require('../models/Subscription');
const PriceHistory = require('../models/PriceHistory');
const SubscriptionHistory = require('../models/SubscriptionHistory');
const { monthlyEquivalent } = require('../utils/calculations');
const { spendingSummary } = require('../utils/spending');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const [subscriptions, priceHistory, subscriptionHistory] = await Promise.all([
    Subscription.find({ userId: req.user._id }),
    PriceHistory.find({ userId: req.user._id }).sort({ changedAt: -1 }).limit(200),
    SubscriptionHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(500)
  ]);
  const active = subscriptions.filter((item) => item.status === 'Active' && !item.isFreeTrial);
  const spending = spendingSummary(subscriptions, priceHistory, req.user, new Date(), subscriptionHistory);
  const categories = {};
  const cycles = {};
  let mostExpensive = null;
  active.forEach((item) => {
    const monthly = monthlyEquivalent(item);
    categories[item.category] = (categories[item.category] || 0) + monthly;
    cycles[item.billingCycle] = (cycles[item.billingCycle] || 0) + 1;
    if (!mostExpensive || monthly > monthlyEquivalent(mostExpensive)) mostExpensive = item;
  });
  const upcomingEnd = new Date();
  upcomingEnd.setDate(upcomingEnd.getDate() + 30);
  const upcomingTotal = active.filter((item) => item.nextRenewalDate >= new Date() && item.nextRenewalDate <= upcomingEnd)
    .reduce((sum, item) => sum + item.amount, 0);
  res.json({
    monthlySpending: spending.currentMonthly,
    previousMonthlySpending: spending.previousMonthly,
    monthlyChangePercent: spending.percentChange,
    yearlySpending: spending.yearlySpending,
    categorySpending: Object.entries(categories).map(([name, value]) => ({ name, value: Math.round(value) })),
    categoryCounts: Object.keys(categories).map((name) => ({ name, count: active.filter((item) => item.category === name).length })),
    billingCycleDistribution: Object.entries(cycles).map(([name, value]) => ({ name, value })),
    monthlyTrend: spending.trend,
    mostExpensive: mostExpensive ? { serviceName: mostExpensive.serviceName, amount: monthlyEquivalent(mostExpensive) } : null,
    potentialSavings: active.filter((item) => item.isMarkedForReview).reduce((sum, item) => sum + monthlyEquivalent(item), 0) * 12,
    insights: spending.insights,
    priceChangesThisMonth: priceHistory.filter((item) => {
      const current = new Date();
      return item.changedAt.getFullYear() === current.getFullYear() && item.changedAt.getMonth() === current.getMonth();
    }).length,
    upcomingRenewalTotal: upcomingTotal
  });
});

module.exports = router;
