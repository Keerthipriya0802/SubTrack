const test = require('node:test');
const assert = require('node:assert/strict');
const { dateKey, eventKey } = require('../services/notifications');
const { daysRemaining, budgetUtilization } = require('../utils/calculations');

test('notification date keys use a stable UTC calendar date', () => {
  assert.equal(dateKey(new Date('2026-12-14T23:30:00.000Z')), '2026-12-14');
  assert.equal(dateKey('not-a-date'), null);
});

test('notification dedupe keys include subscription and event identity', () => {
  assert.equal(eventKey('sub1', 'renewal', '2026-12-21', 7), 'sub1:renewal:2026-12-21:7');
  assert.equal(eventKey('user1', 'budget-exceeded', '2026-12'), 'user1:budget-exceeded:2026-12');
});

test('renewal and trial offsets identify 7, 3, 1, and due-today days', () => {
  const now = new Date();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  for (const offset of [7, 3, 1, 0]) {
    const target = new Date(today);
    target.setUTCDate(target.getUTCDate() + offset);
    assert.equal(daysRemaining(target), offset);
  }
});

test('budget notification thresholds start at 80 percent and exceeded at more than 100 percent', () => {
  assert.equal(budgetUtilization(80, 100), 80);
  assert.equal(budgetUtilization(100, 100), 100);
  assert.equal(budgetUtilization(101, 100), 101);
  assert.equal(budgetUtilization(50, 0), 0);
});
