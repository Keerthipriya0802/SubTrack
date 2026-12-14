const test = require('node:test');
const assert = require('node:assert/strict');
const { monthlyEquivalent, daysRemaining, nextRenewalDate, budgetUtilization } = require('../utils/calculations');
const { spendingSummary } = require('../utils/spending');
const { toCsv } = require('../utils/csv');

test('monthly equivalents use each billing cycle', () => {
  assert.equal(monthlyEquivalent({ amount: 12, billingCycle: 'Weekly' }), 52);
  assert.equal(monthlyEquivalent({ amount: 300, billingCycle: 'Quarterly' }), 100);
  assert.equal(monthlyEquivalent({ amount: 600, billingCycle: 'Half-Yearly' }), 100);
  assert.equal(monthlyEquivalent({ amount: 1200, billingCycle: 'Yearly' }), 100);
});

test('monthly renewal dates clamp to the final day of shorter months', () => {
  assert.equal(nextRenewalDate(new Date('2026-01-31T00:00:00.000Z'), 'Monthly').toISOString(), '2026-02-28T00:00:00.000Z');
  assert.equal(nextRenewalDate(new Date('2026-02-28T00:00:00.000Z'), 'Monthly').toISOString(), '2026-03-31T00:00:00.000Z');
  assert.equal(nextRenewalDate(new Date('2024-02-29T00:00:00.000Z'), 'Yearly').toISOString(), '2025-02-28T00:00:00.000Z');
  assert.equal(nextRenewalDate(new Date('2026-12-25T00:00:00.000Z'), 'Monthly').toISOString(), '2027-01-25T00:00:00.000Z');
});

test('budget utilization safely handles an unset budget', () => {
  assert.equal(budgetUtilization(50, 0), 0);
  assert.equal(budgetUtilization(80, 100), 80);
});

test('spending comparison reconstructs prior prices and handles zero prior spend', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  const subscriptions = [
    { _id: 'older', status: 'Active', isFreeTrial: false, category: 'Software', amount: 100, billingCycle: 'Monthly', createdAt: new Date('2026-10-01'), nextRenewalDate: new Date('2026-12-20'), usageStatus: 'Frequently Used' },
    { _id: 'newer', status: 'Active', isFreeTrial: false, category: 'Entertainment', amount: 50, billingCycle: 'Monthly', createdAt: new Date('2026-12-05'), nextRenewalDate: new Date('2026-12-21'), usageStatus: 'Rarely Used' }
  ];
  const history = [{ subscriptionId: 'older', difference: 20, monthlyDifference: 20, billingCycle: 'Monthly', changedAt: new Date('2026-12-03') }];
  const summary = spendingSummary(subscriptions, history, { monthlyBudget: 200 }, now);
  assert.equal(summary.currentMonthly, 150);
  assert.equal(summary.previousMonthly, 80);
  assert.equal(summary.percentChange, 87.5);
  assert.equal(summary.currentMonthPriceDelta, 20);
  assert.ok(summary.insights.some((item) => item.includes('increased by 87.5%')));

  const noHistory = spendingSummary([subscriptions[1]], [], { monthlyBudget: 0 }, now);
  assert.equal(noHistory.previousMonthly, 0);
  assert.equal(noHistory.percentChange, null);
});

test('spending comparison includes cancellations and billing-cycle changes in prior month totals', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  const cancelled = { _id: 'cancelled', status: 'Cancelled', isFreeTrial: false, category: 'Software', amount: 120, billingCycle: 'Monthly', createdAt: new Date('2026-10-01') };
  const switched = { _id: 'switched', status: 'Active', isFreeTrial: false, category: 'Software', amount: 120, billingCycle: 'Yearly', createdAt: new Date('2026-10-01') };
  const history = [
    { _id: 'h1', subscriptionId: 'cancelled', action: 'cancelled', createdAt: new Date('2026-12-03'), previousValues: { status: 'Active' }, newValues: { status: 'Cancelled' } },
    { _id: 'h2', subscriptionId: 'switched', action: 'billing_cycle_changed', createdAt: new Date('2026-12-04'), previousValues: { amount: 120, billingCycle: 'Monthly' }, newValues: { amount: 120, billingCycle: 'Yearly' } }
  ];
  const result = spendingSummary([cancelled, switched], [], { monthlyBudget: 0 }, now, history);
  assert.equal(result.currentMonthly, 10);
  assert.equal(result.previousMonthly, 240);
  assert.equal(result.percentChange, -95.83333333333334);
});

test('CSV export quotes cells and prevents spreadsheet formula execution', () => {
  assert.equal(toCsv(['name', 'note'], [{ name: 'Netflix', note: '=SUM(A1:A2), "unsafe"' }]), '"name","note"\r\n"Netflix","\'=SUM(A1:A2), ""unsafe"""');
});
