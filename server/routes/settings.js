const express = require('express');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

router.put('/budget', async (req, res) => {
  const monthlyBudget = Number(req.body.monthlyBudget);
  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0) return res.status(400).json({ message: 'Enter a valid monthly budget' });
  req.user.monthlyBudget = monthlyBudget;
  await req.user.save();
  res.json({ monthlyBudget });
});

module.exports = router;
