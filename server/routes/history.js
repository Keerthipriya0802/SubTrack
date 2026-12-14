const express = require('express');
const auth = require('../middleware/auth');
const PriceHistory = require('../models/PriceHistory');
const SubscriptionHistory = require('../models/SubscriptionHistory');
const router = express.Router();
router.use(auth);

router.get('/prices', async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.subscriptionId) filter.subscriptionId = req.query.subscriptionId;
  const priceHistory = await PriceHistory.find(filter).populate('subscriptionId', 'serviceName').sort({ changedAt: -1 }).limit(200);
  res.json({ priceHistory });
});

router.get('/activity', async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.subscriptionId) filter.subscriptionId = req.query.subscriptionId;
  if (req.query.action) filter.action = req.query.action;
  const history = await SubscriptionHistory.find(filter).populate('subscriptionId', 'serviceName').sort({ createdAt: -1 }).limit(300);
  res.json({ history });
});

module.exports = router;
