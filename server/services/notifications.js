const Notification = require('../models/Notification');

const dateKey = (date) => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
};

const eventKey = (...parts) => parts
  .filter((part) => part !== undefined && part !== null && part !== '')
  .map((part) => String(part))
  .join(':');

async function createNotification({
  userId,
  subscriptionId,
  type,
  title,
  message,
  scheduledDate = new Date(),
  dedupeKey,
  channels = ['in-app'],
  emailSent = false
}) {
  if (!dedupeKey) throw new Error('Notification dedupeKey is required');
  return Notification.findOneAndUpdate(
    { dedupeKey },
    {
      $set: { channels },
      $setOnInsert: {
        userId,
        subscriptionId,
        type,
        title,
        message,
        scheduledDate,
        dedupeKey,
        emailSent
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

module.exports = { createNotification, dateKey, eventKey };
