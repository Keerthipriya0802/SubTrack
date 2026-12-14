const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/subscriptions', require('./routes/subscriptions'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/renewals', require('./routes/renewals'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/trials', require('./routes/trials'));
app.use('/api/history', require('./routes/history'));
app.use('/api/reminders', require('./routes/reminders'));
app.use('/api/import-export', require('./routes/importExport'));
app.use('/api/households', require('./routes/households'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
});

const port = process.env.PORT || 5000;
connectDB()
  .then(() => {
    require('./services/reminderJobs').startReminderJobs();
    app.listen(port, () => console.log(`Server running on port ${port}`));
  })
  .catch((error) => {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  });
