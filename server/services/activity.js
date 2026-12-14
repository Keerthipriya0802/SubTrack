const SubscriptionHistory = require('../models/SubscriptionHistory');

module.exports = (userId, subscriptionId, action, description, previousValues, newValues, session) => {
  const entry = new SubscriptionHistory({ userId, subscriptionId, action, description, previousValues, newValues });
  return session ? entry.save({ session }) : entry.save();
};
