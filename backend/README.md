# Expense Claim Portal

## Features

- Employee, Manager, Accounts, and Admin roles
- Employee claim submission with receipt images or PDFs
- Duplicate receipt prevention per employee, including simultaneous submissions
- Approval order: Submitted → Manager Approved → Accounts Approved → Paid
- Rejection with a required reason and a timestamped history on every claim
- Per-category claim limits and over-limit warnings, with category activation, deactivation, and deletion
- Monthly reports by category, employee, and department, with charts and Excel export
- Cloudinary receipt storage for claim attachments and Brevo email alerts
- Server-side OCR for image and PDF receipts; claims are blocked when totals are unreadable or don't match
- PDF invoices emailed when claims are submitted and again with Paid status
- Employee payout details encrypted at rest and shown to Accounts only for approved claims
- Manual payout recording only; the portal does not transfer money or connect to PayFast
- Multiple companies can use one deployment, with isolated users, categories, claims, and reports
- Company self-registration creates its Admin and a private staff signup code

Starter category limits are Fuel Rs 5,000, Travel Rs 10,000, Meals Rs 2,500, and Petty Cash Rs 5,000. Administrators can edit these values in the portal.

## Local setup

1. Use Node.js 22.13 or newer for the backend and install its dependencies with `npm install` in `backend`.
2. Copy `.env.example` to `.env`. Set `MONGO_URI` and a long random `JWT_SECRET`.
3. Optionally set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` to create an Admin for the existing-data company on startup. Otherwise, register a company at `/company-signup`; the registering user becomes its Admin.
4. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for receipts. Set `BANK_DETAILS_ENCRYPTION_KEY` to a generated 32-byte hex key. Configure `BREVO_API_KEY`, `MAIL_FROM`, and `FRONTEND_URL` for claim invoices and password reset emails.
5. Start the API with `npm run dev` in `backend`.
6. Install frontend dependencies with `npm install` in `frontend`, then run `npm run dev`. The Vite development server proxies `/api` to `http://localhost:5000`.

Each company has a separate workspace. Company registration gives the first user Admin access and generates a signup code, which the Admin can share with staff. Staff select Employee, Manager, or Accounts at signup; each request stays inactive until that company's Admin approves it. Administrators can also manage roles and departments. Only one active Manager is allowed per company; that Manager reviews the company's employee claims.

On startup, existing unassigned users, categories, and claims are migrated into one company. Set `COMPANY_NAME` to choose its display name; otherwise it is named “Existing Company.” Historical invoices retain their saved company name.

## Deployment configuration

Deploy MongoDB and the Node API, then deploy the Vite frontend as a static site. Configure the API's secrets and service credentials in the hosting provider's environment settings, restrict `CORS_ORIGIN` to the deployed frontend origin, and set frontend `VITE_API_URL` to the deployed API base URL plus `/api`. Use a persistent MongoDB service and Cloudinary (or another configured object store) for uploaded receipts. Do not commit `.env` or production credentials.

Receipt OCR runs on the API server for image and PDF uploads. The OCR service needs outbound internet access on first use to fetch its English language data. Employees must enter the manually printed amount and it must match the OCR-read total before submission. PDF receipts are limited to 10 pages.

Password reset emails use a one-time token that expires after 30 minutes. `FRONTEND_URL` must be the deployed frontend origin so reset links point back to the application. Employee bank details are encrypted in MongoDB using `BANK_DETAILS_ENCRYPTION_KEY`; back up this key securely because it is required to decrypt saved details. Configure `PAYOUT_SENDER_NAME`, `PAYOUT_SENDER_BANK`, and at least one of `PAYOUT_SENDER_ACCOUNT_NUMBER` or `PAYOUT_SENDER_IBAN` to display company sender details in the Accounts payout dialog. The dialog can still record a manually handled payment without those optional sender fields, but it does not initiate a transfer.
