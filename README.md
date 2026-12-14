# SubTrack

SubTrack is a MERN subscription manager for tracking recurring payments, free trials, renewals, budgets, and subscription activity.

## Features

- Dashboard with spending, budget, and upcoming-renewal summaries
- Subscription management with search, filters, and free-trial tracking
- Combined upcoming-renewals, calendar, and trial views
- Spending analytics and subscription health insights
- Price and activity history on each subscription
- Renewal and trial reminders, including calendar export
- CSV subscription import with validation and preview
- Subscription CSV export, plus optional analytics and history exports
- Household subscriptions and invitations
- Email verification during account registration and when changing an email address

## Requirements

- Node.js 20.19+ or 22.12+ (required by the Vite version used by the client)
- MongoDB (local MongoDB or MongoDB Atlas)
- SMTP credentials to send verification and reminder emails

The project has separate `client` and `server` packages; there is no root-level npm script.

## Setup

### 1. Configure the backend

In PowerShell:

```powershell
cd server
Copy-Item .env.example .env
npm install
```

Edit `server/.env` and set your MongoDB connection string and a strong JWT secret:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/subtrack
JWT_SECRET=replace-with-a-long-random-secret
PORT=5000
CLIENT_URL=http://localhost:5173
```

For MongoDB Atlas, use your Atlas connection string for `MONGODB_URI`. Keep `.env` private and never commit real credentials.

### 2. Configure email delivery

SMTP is required for verification codes and email reminders. For Gmail, enable 2-Step Verification and create a Google App Password. Use the app password, not your regular Google password:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-address@gmail.com
SMTP_PASS=your-google-app-password
SMTP_FROM=your-address@gmail.com
```

If SMTP is not configured or cannot send, registration will not sign in the new account. Configure SMTP and restart the backend, then request/resend a verification code.

### 3. Start the backend

From the `server` directory:

```powershell
npm run dev
```

The API listens on `http://localhost:5000` by default. Check `http://localhost:5000/api/health` for the health response.

### 4. Start the frontend

Open another terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The frontend uses `http://localhost:5000/api` by default. To use a different API URL, set `VITE_API_URL` in the client environment, for example:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

## Demo account

The login page shows **Try demo account** during Vite development. On first use, the backend creates the following demo account and adds sample subscriptions:

- Email: `user@gmail.com`
- Password: `user`

The server-side demo endpoint is disabled by default. For local development only, set this in `server/.env`:

```dotenv
DEMO_LOGIN_ENABLED=true
```

Restart the backend after changing the flag. Never enable demo login in production; demo credentials are public and the account uses shared sample data. If `user@gmail.com` already belongs to a non-demo user, SubTrack refuses to modify that account.

## Tests and checks

Run backend tests:

```powershell
cd server
npm test
```

Run frontend lint and production build:

```powershell
cd client
npm run lint
npm run build
```

## Project layout

```text
client/       React, Vite, and frontend application
server/       Express API, Mongoose models, and backend tests
```

The API is mounted under `/api`. Authentication uses JWT bearer tokens; private subscription and household data is scoped by the authenticated user or household membership.
