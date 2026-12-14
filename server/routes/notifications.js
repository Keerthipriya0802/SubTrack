const express = require('express');
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = {
      userId: req.user._id,
      $or: [{ channels: 'in-app' }, { channels: { $exists: false } }]
    };
    if (req.query.status === 'unread') filter.isRead = false;
    if (req.query.status === 'read') filter.isRead = true;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .select('_id subscriptionId title message type scheduledDate isRead createdAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({
        userId: req.user._id,
        isRead: false,
        $or: [{ channels: 'in-app' }, { channels: { $exists: false } }]
      })
    ]);
    res.json({
      notifications,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not load notifications' });
  }
});

router.get('/unread-count', async (req, res) => {
  const count = await Notification.countDocuments({
    userId: req.user._id,
    isRead: false,
    $or: [{ channels: 'in-app' }, { channels: { $exists: false } }]
  });
  res.json({ unreadCount: count });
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
