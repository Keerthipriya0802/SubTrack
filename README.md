# SubTrack – Smart Subscription & Renewal Manager

**A MERN Stack Application for Managing Subscriptions, Tracking Renewals, and Monitoring Recurring Expenses.**

## 1. Project Overview

SubTrack is a full-stack subscription management application developed using the MERN stack. It helps users manage recurring subscriptions, track free trials, monitor renewal dates, analyze spending patterns, and identify subscriptions that are rarely used.

The application provides a centralized dashboard to manage subscription expenses, monitor upcoming payments, and make informed decisions about recurring services.

## 2. Problem Statement

People subscribe to multiple digital services but often struggle to remember renewal dates, track recurring expenses, and manage free trials. This can lead to unexpected payments and unnecessary spending.

SubTrack addresses these problems by providing a centralized platform for managing subscriptions, tracking renewals, monitoring budgets, and analyzing subscription activity.

## 3. Features

### Dashboard
- Overview of total subscriptions and recurring expenses.
- Monthly and yearly spending summaries.
- Budget monitoring and upcoming renewal information.
- Subscription health insights.

### Subscription Management
- Add, view, update, and delete subscriptions.
- Search and filter subscriptions.
- Track subscription categories and billing cycles.
- Monitor free trials and expiration dates.

### Renewal Management
- Track upcoming and overdue renewals.
- Calendar-based renewal and trial views.
- Renewal and free-trial reminders.
- Calendar export functionality.

### Smart Notifications
- Upcoming renewal reminders.
- Renewal due today and overdue alerts.
- Free-trial expiration reminders.
- Price increase notifications.
- Budget warning and budget exceeded alerts.
- Unused subscription notifications.
- Mark notifications as read and manage notification history.

### Expense Analytics
- Monthly and yearly expense calculations.
- Category-wise spending analytics.
- Subscription activity and price history.
- Subscription health insights.

### Additional Features
- CSV subscription import with validation and preview.
- Export subscriptions and analytics data.
- Household subscription management and invitations.
- Email verification during registration and email address changes.

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| MongoDB | Database |
| Express.js | Backend framework |
| React.js | Frontend development |
| Node.js | Server-side runtime |
| Mongoose | MongoDB object modeling |
| Vite | Frontend build tool |
| Bootstrap | UI styling |
| Custom CSS | Application styling |
| Axios | API communication |
| JWT | Authentication |
| bcrypt | Password hashing |
| Lucide React | Icons |

## 5. Application Architecture

SubTrack follows a client-server architecture using the MERN stack.

### Frontend
- React components for reusable UI elements.
- Feature-based organization.
- Axios for communication with backend APIs.
- Responsive dashboard and application pages.

### Backend
- Node.js and Express.js for REST API development.
- Routes for handling application requests.
- Controllers for request and response handling.
- Services for reusable business logic.
- Mongoose models for database operations.
- Authentication and authorization middleware.

### Database
MongoDB stores application data using collections and Mongoose models.

The application manages user accounts, subscriptions, notifications, subscription activity, and household-related information.

### Architecture Flow

```text
       React Frontend
              |
              | Axios API Requests
              |
       Express.js API
              |
       Authentication
        Middleware
              |
       Routes & Controllers
              |
        Business Logic
              |
       Mongoose Models
              |
          MongoDB
```

## 6. Project Structure

```text
SubTrack/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   └── package.json
│
├── README.md
└── .gitignore
```

## 7. Installation and Setup

### Prerequisites

- Node.js 20.19+ or 22.12+
- MongoDB (Local MongoDB or MongoDB Atlas)
- npm
- SMTP credentials for email verification and email reminders.

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd SubTrack
```

### Step 2: Configure the Backend

```bash
cd server
npm install
```

Copy the example environment file:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Configure the following environment variables in `server/.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/subtrack
JWT_SECRET=your-long-random-secret
PORT=5000
CLIENT_URL=http://localhost:5173
```

For MongoDB Atlas, replace the MongoDB URI with your Atlas connection string.

### Step 3: Configure Email Delivery

SubTrack uses SMTP for email verification and email reminders.

For Gmail, enable 2-Step Verification and generate a Google App Password.

Add the following configuration to `server/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-google-app-password
SMTP_FROM=your-email@gmail.com
```

Keep all credentials private and never commit your `.env` file.

### Step 4: Start the Backend

From the `server` directory:

```bash
npm run dev
```

The backend runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

### Step 5: Start the Frontend

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open the Vite development URL:

`http://localhost:5173`

The frontend communicates with the backend through:

`http://localhost:5000/api`

To configure a different API URL, set `VITE_API_URL` in the client environment.

## 8. Demo Account

The login page provides a **Try Demo Account** option during Vite development.

Demo credentials:

- **Email:** user@gmail.com
- **Password:** user

For local development only, enable the demo endpoint in `server/.env`:

```env
DEMO_LOGIN_ENABLED=true
```

Restart the backend after changing the configuration.

**Note:** Demo login should never be enabled in production because the credentials are publicly available and the account contains shared sample data.

## 9. Testing and Validation

Testing was performed to verify backend functionality and frontend quality.

### Backend Testing

Run:

```bash
cd server
npm test
```

Backend test results:

- 10 tests passed.
- 0 tests failed.

### Frontend Linting

Run:

```bash
cd client
npm run lint
```

### Production Build

Run:

```bash
cd client
npm run build
```

The frontend linting and production build completed successfully after implementing the notification interface.

### Important Workflows Verified

- Subscription CRUD operations.
- Notification generation and management APIs.
- Notification read and unread functionality.
- Backend API responses.
- Frontend linting and production build.

## 10. Application Screenshots

Screenshots of the application are included below to demonstrate the user interface and major features.

Add your actual screenshots to the `screenshots/` directory and update the image paths.

| Screen | Screenshot |
|---|---|
| Dashboard | https://drive.google.com/file/d/1QkYBQyEmR_cYJuxOl-O43b6NoZnpgWXn/view?usp=sharing |
| Subscription Management | https://drive.google.com/file/d/1nZtb7z9pcybq2nk4YzdqUXcuAEKTiGOm/view?usp=sharing |
| Renewals & Calendar | https://drive.google.com/file/d/179JrqKi4w0Wi6DsJKxumMy6pQEZHjdyU/view?usp=sharing |
| Notifications | https://drive.google.com/file/d/17bvA697_muGQ6sc4C51YG2ur4ESr_p0r/view?usp=sharing |



```

## 11. AI Development Experience – Code0

I used the Code0 VS Code Extension during SubTrack development to assist with application architecture planning, feature implementation, and debugging.

Code0 supported the development process by suggesting implementation approaches and helping improve development efficiency. I reviewed the generated changes and independently verified the implementation.

### Development Activities Using Code0

**1. Application Architecture Planning**

- **Task:** Planned the MERN stack application architecture.
- **Prompt:** Asked Code0 to analyze project requirements and suggest frontend and backend folder structures, database collections, REST API endpoints, application workflows, and development order.
- **How Code0 Helped:** Suggested a modular architecture with feature-based frontend organization and separate backend routes, controllers, services, and models.
- **Independent Verification:** Reviewed the proposed architecture against project requirements.
- **Outcome:** Established a structured development plan.

**2. Smart Notification System – Backend Development**

- **Task:** Implemented notification generation and backend APIs.
- **Prompt:** Asked Code0 to implement a notification system using MongoDB subscription data, including renewal reminders, trial expiration alerts, overdue renewals, budget warnings, price increases, and unused subscription alerts.
- **How Code0 Helped:** Assisted with notification model updates, notification generation logic, duplicate prevention, and authenticated APIs.
- **Independent Verification:** Reviewed the implementation and executed backend tests.
- **Outcome:** Implemented notification generation and management APIs. Backend tests passed with 10 tests and 0 failures.

**3. Smart Notification System – Frontend Development**

- **Task:** Developed the notification dropdown and dedicated Notifications page.
- **Prompt:** Asked Code0 to implement unread counts, notification filters, mark-as-read functionality, deletion, and notification history.
- **How Code0 Helped:** Assisted with React UI implementation and integration with notification APIs.
- **Independent Verification:** Checked notification interactions, frontend linting, and production build.
- **Outcome:** Implemented the notification interface with All, Unread, and Read filters, pagination, and loading, empty, and error states.

**4. Debugging and Code Improvement**

- **Task:** Identified and corrected frontend linting issues.
- **Prompt:** Asked Code0 to review the notification interface and identify React-specific linting problems.
- **How Code0 Helped:** Assisted in identifying issues and suggesting corrections.
- **Independent Verification:** Reran frontend linting and production build commands.
- **Outcome:** Frontend linting passed and the Vite production build completed successfully.

### Key Learning

Using Code0 helped me understand application architecture, implement full-stack features, and improve my debugging approach. I treated AI-generated suggestions as a starting point, reviewed the changes, and verified the implementation through testing.

## 12. Security and Validation

- Passwords are hashed using bcrypt.
- JWT-based authentication protects private APIs.
- Subscription and household data access is scoped to authenticated users or household membership.
- Email verification is required during account registration and email changes.
- Environment variables are used to protect sensitive configuration.
- API operations include appropriate input validation and ownership checks.

## 13. Known Limitations

- SMTP configuration is required for email verification and email reminders.
- Demo login is intended only for local development.
- Currency conversion between different currencies is not included in spending calculations.
- A MongoDB connection is required for application functionality.

## 14. Future Enhancements

- Mobile application support.
- Advanced spending predictions.
- More detailed subscription usage reports.
- Additional notification delivery preferences.
- Multi-currency expense conversion.

## 15. Project Information

**Project Name:** SubTrack – Smart Subscription & Renewal Manager

**Project Type:** Full-Stack Web Application

**Technology:** MERN Stack

**Developer:** Keerthi Priya N.

**GitHub Repository:** YOUR_GITHUB_REPOSITORY_URL

**Live Demo:** YOUR_DEPLOYMENT_URL

---

Developed as a practical full-stack application to demonstrate MERN stack development, database management, API integration, application testing, debugging, and AI-assisted software development.