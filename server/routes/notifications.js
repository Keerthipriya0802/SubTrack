const express = require('express');
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id, $or: [{ channels: 'in-app' }, { channels: { $exists: false } }] }).sort({ createdAt: -1 }).limit(100);
  res.json({ notifications, unreadCount: notifications.filter((item) => !item.isRead).length });
});

router.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false, $or: [{ channels: 'in-app' }, { channels: { $exists: false } }] }, { isRead: true });
  res.json({ message: 'All notifications marked as read' });
});

router.patch('/:id/read', async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  res.json({ notification });
});

router.delete('/:id', async (req, res) => {
  const notification = await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  res.json({ message: 'Notification deleted' });
});

module.exports = router;
