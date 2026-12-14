const mongoose = require('mongoose');

const householdSubscriptionSchema = new mongoose.Schema({
  householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Household', required: true, index: true },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  responsibleMemberId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  serviceName: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR' },
  billingCycle: { type: String, enum: ['Weekly', 'Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'], required: true },
  nextRenewalDate: { type: Date, required: true },
  status: { type: String, enum: ['Active', 'Paused', 'Cancelled'], default: 'Active' }
}, { timestamps: true });

module.exports = mongoose.model('HouseholdSubscription', householdSubscriptionSchema);
