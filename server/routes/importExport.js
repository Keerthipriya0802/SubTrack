const express = require('express');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const auth = require('../middleware/auth');
const Subscription = require('../models/Subscription');
const PriceHistory = require('../models/PriceHistory');
const SubscriptionHistory = require('../models/SubscriptionHistory');
const { toCsv } = require('../utils/csv');
const activity = require('../services/activity');
const withTransaction = require('../utils/withTransaction');
const router = express.Router();
router.use(auth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!/\.csv$/i.test(file.originalname)) return callback(new Error('Upload a .csv file'));
    callback(null, true);
  }
});
const headers = ['serviceName', 'category', 'amount', 'currency', 'billingCycle', 'startDate', 'nextRenewalDate', 'paymentMethod', 'status', 'usageStatus'];
const normalizeRow = (row) => ({
  serviceName: String(row.serviceName || '').trim(),
  category: String(row.category || '').trim(),
  amount: Number(row.amount),
  currency: String(row.currency || 'INR').trim().toUpperCase(),
  billingCycle: String(row.billingCycle || '').trim(),
  startDate: row.startDate,
  nextRenewalDate: row.nextRenewalDate,
  paymentMethod: String(row.paymentMethod || '').trim(),
  status: String(row.status || 'Active').trim(),
  usageStatus: String(row.usageStatus || 'Occasionally Used').trim()
});

async function validateRows(rows, userId) {
  const existing = await Subscription.find({ userId }, 'serviceName').lean();
  const names = new Set(existing.map((item) => item.serviceName.toLowerCase()));
  const results = [];
  for (const [index, raw] of rows.entries()) {
    const row = normalizeRow(raw);
    const nameKey = row.serviceName.toLowerCase();
    if (!row.serviceName) { results.push({ row: index + 1, data: row, error: 'Service name is required' }); continue; }
    if (names.has(nameKey)) { results.push({ row: index + 1, data: row, error: 'Duplicate subscription name' }); continue; }
    if (raw.amount == null || String(raw.amount).trim() === '') { results.push({ row: index + 1, data: row, error: 'Amount is required' }); continue; }
    if (!Number.isFinite(row.amount) || row.amount < 0) { results.push({ row: index + 1, data: row, error: 'Amount must be a non-negative number' }); continue; }
    if (Number.isNaN(Date.parse(row.startDate)) || Number.isNaN(Date.parse(row.nextRenewalDate))) { results.push({ row: index + 1, data: row, error: 'Start and renewal dates must be valid dates' }); continue; }
    const model = new Subscription({ ...row, userId });
    try {
      await model.validate();
      names.add(nameKey);
      results.push({ row: index + 1, data: row, error: null });
    } catch (error) {
      results.push({ row: index + 1, data: row, error: Object.values(error.errors).map((item) => item.message).join(', ') });
    }
  }
  return results;
}

router.post('/subscriptions/preview', (req, res, next) => upload.single('file')(req, res, (error) => {
  if (error) return res.status(400).json({ message: error.message });
  next();
}), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Select a CSV file' });
  let records;
  try { records = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true, relax_column_count: false }); }
  catch (error) { return res.status(400).json({ message: `Invalid CSV: ${error.message}` }); }
  if (!records.length) return res.status(400).json({ message: 'CSV contains no data rows' });
  if (records.length > 500) return res.status(400).json({ message: 'CSV may contain at most 500 records' });
  const actualHeaders = Object.keys(records[0]);
  const missing = headers.filter((header) => !actualHeaders.includes(header));
  if (missing.length) return res.status(400).json({ message: `Missing required columns: ${missing.join(', ')}` });
  const rows = await validateRows(records, req.user._id);
  res.json({ rows, validCount: rows.filter((item) => !item.error).length, invalidCount: rows.filter((item) => item.error).length });
});

router.post('/subscriptions/confirm', async (req, res) => {
  if (!Array.isArray(req.body.rows) || req.body.rows.length === 0 || req.body.rows.length > 500) return res.status(400).json({ message: 'Provide between 1 and 500 rows to import' });
  const validated = await validateRows(req.body.rows, req.user._id);
  const valid = validated.filter((item) => !item.error);
  const invalid = validated.filter((item) => item.error);
  const created = await withTransaction(async (session) => {
    const records = [];
    for (const item of valid) {
      const [subscription] = await Subscription.create([{ ...item.data, userId: req.user._id }], { session });
      await activity(req.user._id, subscription._id, 'created', `${subscription.serviceName} subscription imported from CSV`, null, { serviceName: subscription.serviceName, amount: subscription.amount }, session);
      records.push(subscription);
    }
    return records;
  });
  res.status(201).json({ imported: created.length, invalid, subscriptions: created });
});

router.get('/subscriptions.csv', async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
  const fields = headers.concat(['isFreeTrial', 'trialStartDate', 'trialEndDate', 'paidPlanAmount', 'billingCycleAfterTrial', 'autoRenewalEnabled']);
  res.type('text/csv').attachment('subtrack-subscriptions.csv').send(toCsv(fields, subscriptions));
});

router.get('/analytics.csv', async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id, status: 'Active', isFreeTrial: false }).lean();
  const { monthlyEquivalent } = require('../utils/calculations');
  const rows = subscriptions.map((item) => ({ serviceName: item.serviceName, category: item.category, amount: item.amount, currency: item.currency, billingCycle: item.billingCycle, monthlyEquivalent: monthlyEquivalent(item), annualEquivalent: monthlyEquivalent(item) * 12 }));
  const fields = ['serviceName', 'category', 'amount', 'currency', 'billingCycle', 'monthlyEquivalent', 'annualEquivalent'];
  res.type('text/csv').attachment('subtrack-analytics.csv').send(toCsv(fields, rows));
});

router.get('/price-history.csv', async (req, res) => {
  const prices = await PriceHistory.find({ userId: req.user._id }).populate('subscriptionId', 'serviceName').sort({ changedAt: -1 }).lean();
  const rows = prices.map((item) => ({ serviceName: item.subscriptionId?.serviceName || 'Removed subscription', previousAmount: item.previousAmount, newAmount: item.newAmount, difference: item.difference, percentageChange: item.percentageChange, monthlyDifference: item.monthlyDifference, annualDifference: item.annualDifference, currency: item.currency, changedAt: item.changedAt }));
  const fields = ['serviceName', 'previousAmount', 'newAmount', 'difference', 'percentageChange', 'monthlyDifference', 'annualDifference', 'currency', 'changedAt'];
  res.type('text/csv').attachment('subtrack-price-history.csv').send(toCsv(fields, rows));
});

router.get('/activity.csv', async (req, res) => {
  const history = await SubscriptionHistory.find({ userId: req.user._id }).populate('subscriptionId', 'serviceName').sort({ createdAt: -1 }).lean();
  const rows = history.map((item) => ({ serviceName: item.subscriptionId?.serviceName || 'Removed subscription', action: item.action, description: item.description, previousValues: JSON.stringify(item.previousValues || {}), newValues: JSON.stringify(item.newValues || {}), createdAt: item.createdAt }));
  const fields = ['serviceName', 'action', 'description', 'previousValues', 'newValues', 'createdAt'];
  res.type('text/csv').attachment('subtrack-activity-history.csv').send(toCsv(fields, rows));
});

module.exports = router;
