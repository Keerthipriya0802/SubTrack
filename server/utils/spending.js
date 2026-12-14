const { monthlyEquivalent } = require('./calculations');

const startOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);
const firstOfNextMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 1);
const priceMonthlyDelta = (change) => change.monthlyDifference ?? monthlyEquivalent({ amount: change.difference, billingCycle: change.billingCycle });
const cycleMonthlyDelta = (item) => {
  const previous = item.previousValues || {};
  const next = item.newValues || {};
  return monthlyEquivalent({ amount: next.amount, billingCycle: next.billingCycle }) - monthlyEquivalent({ amount: previous.amount, billingCycle: previous.billingCycle });
};
const statusActions = new Set(['paused', 'cancelled', 'resumed', 'status_changed', 'deleted']);
const statusAtDate = (item, history, date) => {
  let status = item.status;
  const changes = history
    .filter((change) => String(change.subscriptionId) === String(item._id) && statusActions.has(change.action) && change.createdAt >= date)
    .sort((a, b) => b.createdAt - a.createdAt);
  for (const change of changes) {
    const previous = change.previousValues?.status;
    const next = change.newValues?.status;
    if (change.action === 'deleted' && status === 'Deleted') status = previous || status;
    else if (previous && (!next || status === next)) status = previous;
  }
  return status;
};

function spendingSummary(subscriptions, priceHistory, user, now = new Date(), subscriptionHistory = []) {
  const active = subscriptions.filter((item) => item.status === 'Active' && !item.isFreeTrial);
  const currentMonthStart = startOfMonth(now);
  const nextMonthStart = firstOfNextMonth(now);
  const currentMonthly = active.reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const currentMonthChanges = priceHistory.filter((item) => item.changedAt >= currentMonthStart && item.changedAt < nextMonthStart);
  const currentMonthCycleChanges = subscriptionHistory.filter((item) => item.action === 'billing_cycle_changed' && item.createdAt >= currentMonthStart && item.createdAt < nextMonthStart);
  const currentMonthPriceDelta = currentMonthChanges.reduce((sum, item) => sum + priceMonthlyDelta(item), 0)
    + currentMonthCycleChanges.reduce((sum, item) => sum + cycleMonthlyDelta(item), 0);
  const priorSubscriptions = subscriptions
    .filter((item) => !item.isFreeTrial && item.createdAt < currentMonthStart && statusAtDate(item, subscriptionHistory, currentMonthStart) === 'Active');
  const deletedSubscriptions = subscriptionHistory
    .filter((item) => item.action === 'deleted' && item.createdAt >= currentMonthStart && item.previousValues?.status === 'Active' && !item.previousValues?.isFreeTrial && item.previousValues?.createdAt < currentMonthStart)
    .map((item) => ({ ...item.previousValues, _id: item.subscriptionId, status: 'Deleted' }));
  const priorSubscriptionsWithDeleted = [...priorSubscriptions, ...deletedSubscriptions];
  const priorSubscriptionIds = new Set(priorSubscriptionsWithDeleted.map((item) => String(item._id)));
  const lastMonthBase = priorSubscriptionsWithDeleted
    .reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const lastMonthPriceChanges = currentMonthChanges
    .filter((change) => priorSubscriptionIds.has(String(change.subscriptionId)))
    .reduce((sum, item) => sum + priceMonthlyDelta(item), 0);
  const lastMonthCycleChanges = currentMonthCycleChanges
    .filter((change) => priorSubscriptionIds.has(String(change.subscriptionId)))
    .reduce((sum, item) => sum + cycleMonthlyDelta(item), 0);
  const previousMonthly = lastMonthBase - lastMonthPriceChanges - lastMonthCycleChanges;
  const percentChange = previousMonthly === 0
    ? currentMonthly === 0 ? 0 : null
    : ((currentMonthly - previousMonthly) / previousMonthly) * 100;
  const categoryTotals = new Map();
  for (const item of active) categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + monthlyEquivalent(item));
  const highestCategory = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const nowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  const upcoming = active.filter((item) => item.nextRenewalDate >= now && item.nextRenewalDate <= nowEnd);
  const rareCount = active.filter((item) => ['Rarely Used', 'Not Used'].includes(item.usageStatus)).length;
  const reviewCount = active.filter((item) => item.isMarkedForReview).length;
  const budgetRatio = user.monthlyBudget > 0 ? currentMonthly / user.monthlyBudget : 0;
  const insightChangeCount = currentMonthChanges.length + currentMonthCycleChanges.length;
  const insights = [
    percentChange === null
      ? 'No previous-month spend is available for comparison yet.'
      : `Monthly spending ${percentChange > 0 ? 'increased' : 'decreased'} by ${Math.abs(percentChange).toFixed(1)}% compared with last month.`,
    highestCategory ? `${highestCategory[0]} is your highest spending category at ${highestCategory[1].toFixed(2)} per month.` : 'Add active subscriptions to see your top spending category.',
    rareCount ? `${rareCount} active subscription${rareCount === 1 ? ' is' : 's are'} rarely used or unused.` : 'No active subscriptions are marked rarely used or unused.',
    user.monthlyBudget > 0 && budgetRatio >= 0.8 ? `Your subscription budget is ${budgetRatio >= 1 ? 'exceeded' : 'almost exhausted'} (${Math.round(budgetRatio * 100)}% used).` : null,
    insightChangeCount ? `${insightChangeCount} subscription price or billing change${insightChangeCount === 1 ? '' : 's'} this month affect spending by ${currentMonthPriceDelta >= 0 ? '+' : ''}${currentMonthPriceDelta.toFixed(2)} per month.` : null,
    `Upcoming renewals in the next 30 days total ${upcoming.reduce((sum, item) => sum + item.amount, 0).toFixed(2)}.`,
    reviewCount ? `${reviewCount} active subscription${reviewCount === 1 ? ' is' : 's are'} marked for review.` : null
  ].filter(Boolean);

  const trend = Array.from({ length: 6 }, (_, index) => {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
    const deletedBeforeEnd = subscriptionHistory
      .filter((change) => change.action === 'deleted' && change.previousValues?.createdAt < monthEnd)
      .map((change) => ({ ...change.previousValues, _id: change.subscriptionId, status: 'Deleted' }));
    const historicalItems = [...subscriptions, ...deletedBeforeEnd.filter((deleted) => !subscriptions.some((item) => String(item._id) === String(deleted._id)))];
    const amount = historicalItems.filter((item) => !item.isFreeTrial && item.createdAt < monthEnd && statusAtDate(item, subscriptionHistory, monthEnd) === 'Active').reduce((sum, item) => {
      const current = monthlyEquivalent(item);
      const futureAdjustments = priceHistory
        .filter((change) => String(change.subscriptionId) === String(item._id) && change.changedAt >= monthEnd)
        .reduce((total, change) => total + priceMonthlyDelta(change), 0);
      const futureCycleAdjustments = subscriptionHistory
        .filter((change) => change.action === 'billing_cycle_changed' && String(change.subscriptionId) === String(item._id) && change.createdAt >= monthEnd)
        .reduce((total, change) => total + cycleMonthlyDelta(change), 0);
      return sum + current - futureAdjustments - futureCycleAdjustments;
    }, 0);
    return { month: monthStart.toLocaleString('en-US', { month: 'short' }), amount: Math.max(0, Math.round(amount)) };
  });

  return {
    currentMonthly,
    previousMonthly,
    percentChange,
    currentMonthPriceDelta,
    yearlySpending: currentMonthly * 12,
    highestCategory: highestCategory ? { name: highestCategory[0], amount: highestCategory[1] } : null,
    insights,
    trend
  };
}

module.exports = { spendingSummary };
