const mongoose = require('mongoose');

const householdInvitationSchema = new mongoose.Schema({
  householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'Household', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  tokenHash: { type: String, required: true, unique: true },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  acceptedAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('HouseholdInvitation', householdInvitationSchema);
