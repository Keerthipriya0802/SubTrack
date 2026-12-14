const mongoose = require('mongoose');

const reminderPreferencesSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  daysBefore: { type: [Number], default: [7, 3, 1, 0] },
  customDays: { type: [Number], default: [] },
  inAppEnabled: { type: Boolean, default: true },
  emailEnabled: { type: Boolean, default: false },
  calendarEnabled: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('ReminderPreferences', reminderPreferencesSchema);
