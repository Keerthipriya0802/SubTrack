const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  isDemoData: { type: Boolean, default: false },
  serviceName: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: ['Entertainment', 'Education', 'Productivity', 'Shopping', 'Software', 'Others'] },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, required: true, default: 'INR' },
  billingCycle: { type: String, required: true, enum: ['Weekly', 'Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'] },
  startDate: { type: Date, required: true },
  nextRenewalDate: { type: Date, required: true, index: true },
  paymentMethod: { type: String, required: true, enum: ['UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Other'] },
  status: { type: String, required: true, enum: ['Active', 'Paused', 'Cancelled'], default: 'Active' },
  usageStatus: { type: String, required: true, enum: ['Frequently Used', 'Occasionally Used', 'Rarely Used', 'Not Used'], default: 'Occasionally Used' },
  isMarkedForReview: { type: Boolean, default: false },
  isFreeTrial: { type: Boolean, default: false },
  trialStartDate: { type: Date },
  trialEndDate: { type: Date },
  paidPlanAmount: { type: Number, min: 0 },
  billingCycleAfterTrial: { type: String, enum: ['Weekly', 'Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'] },
  autoRenewalEnabled: { type: Boolean, default: false },
  trialStatus: { type: String, enum: ['Active Trial', 'Expiring Soon', 'Trial Expired', 'Converted to Paid', 'Cancelled'] },
  notes: { type: String, trim: true, default: '' }
}, { timestamps: true });

subscriptionSchema.index({ userId: 1, status: 1, nextRenewalDate: 1 });
module.exports = mongoose.model('Subscription', subscriptionSchema);
