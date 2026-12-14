const mongoose = require('mongoose');

const priceHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', required: true, index: true },
  previousAmount: { type: Number, required: true },
  newAmount: { type: Number, required: true },
  difference: { type: Number, required: true },
  percentageChange: { type: Number, default: null },
  monthlyDifference: { type: Number, required: true },
  annualDifference: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  previousBillingCycle: { type: String, required: true },
  billingCycle: { type: String, required: true },
  changedAt: { type: Date, default: Date.now }
}, { timestamps: false });

module.exports = mongoose.model('PriceHistory', priceHistorySchema);
