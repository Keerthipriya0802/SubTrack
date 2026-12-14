const mongoose = require('mongoose');

const householdSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  members: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now }
  }],
  monthlyBudget: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

householdSchema.index({ 'members.userId': 1 }, { unique: true });
module.exports = mongoose.model('Household', householdSchema);
