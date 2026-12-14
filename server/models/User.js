const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  isDemoAccount: { type: Boolean, default: false },
  isEmailVerified: { type: Boolean, default: true },
  pendingEmail: { type: String, lowercase: true, trim: true, select: false },
  emailVerificationCode: { type: String, select: false },
  emailVerificationExpiresAt: { type: Date, select: false },
  emailVerificationAttempts: { type: Number, default: 0, select: false },
  emailVerificationSentAt: { type: Date, select: false },
  emailVerificationWindowStartedAt: { type: Date, select: false },
  emailVerificationSendCount: { type: Number, default: 0, select: false },
  password: {
    type: String,
    required: true,
    select: false,
    validate: {
      validator(value) { return this.isDemoAccount || value.length >= 6; },
      message: 'Password must be at least 6 characters'
    }
  },
  monthlyBudget: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: 'INR', enum: ['INR', 'USD', 'EUR', 'GBP'] }
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
