# Expense Claim Portal frontend

## Run locally

Install dependencies with `npm install`, then start Vite with `npm run dev`. The development server proxies `/api` requests to `http://localhost:5000`.

For a separately hosted API, set `VITE_API_URL` to its `/api` base URL before building with `npm run build`.

## Portal areas

- Each role opens its own dashboard: Employees track and submit claims, the single Manager reviews all employees' submissions, Accounts handles final approvals and payment, and Admins see organization-wide users, categories, and claim stages.
- Companies can register separate workspaces at `/company-signup`; the registering user becomes the company Admin and receives a staff signup code.
- Staff sign up with their company code and request the Employee, Manager, or Accounts role. The company Admin must approve each request.
- Company names and staff signup codes are managed from the Admin page. Users, claims, categories, and reports are isolated by company.
- Employees submit claims, attach a camera photo or PDF receipt, run optional OCR on images, and follow claim history. The same receipt cannot be claimed twice by one employee.
- The Manager reviews all submitted claims without employee-by-employee assignments.
- Accounts completes final approval and marks approved claims as paid.
- Admins create users, assign departments, manage category limits, and activate, deactivate, or delete categories.
- Accounts and Admins can view monthly charts and export an Excel report.

Receipt images are compressed in the browser. The backend still enforces the 5 MB limit and file type.
