const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
  message: { type: String, required: true },
  type: { type: String, required: true, enum: ['Upcoming renewal', 'Renewal due today', 'Overdue renewal', 'Unused subscription reminder', 'Budget exceeded', 'Budget approaching limit', 'Trial expiring'] },
  scheduledDate: { type: Date, default: Date.now },
  isRead: { type: Boolean, default: false },
  dedupeKey: { type: String, unique: true, sparse: true },
  emailSent: { type: Boolean, default: false },
  channels: { type: [String], enum: ['in-app', 'email'], default: ['in-app'] }
}, { timestamps: true });

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
module.exports = mongoose.model('Notification', notificationSchema);
