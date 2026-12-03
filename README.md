# Upa Tracker

**A Web-Based Boarding House Rent and Billing Management System**

[BSIT-3A] | [Castro, Ronin C.] | [Technological University of the Philippines]

## Problem

Many boarding house owners still record rent, water, and electricity payments in notebooks or chat messages. This leads to missed or late collections, disputes over how much a tenant owes, lost receipts, and no clear view of which rooms are vacant. Tenants also have no easy way to check their balance or payment history.

## Features

**Accounts and security**
- Login with separate access for **admin** (landlord) and **tenant**
- Passwords are hashed with bcrypt, and sessions use JWT
- Tenant registration with a Terms and Conditions agreement
- Activity logs of logins, registrations, and record changes

**Rooms**
- Add, view, edit, and delete rooms
- Upload several photos per room (JPG, PNG, or WEBP, up to 5MB each)
- Cards view with photos, or a table view, with search and status filter
- Room status (Occupied or Vacant) updates automatically from active tenants

**Tenants**
- Add, view, edit, and delete tenant records, with room assignment
- Search and filter by status

**Billing and payments**
- Generate a bill for one tenant, or for all active tenants at once
- Bills include rent, water, electricity, and other charges
- Record full or partial payments (overpayment is blocked)
- Bill status is calculated automatically: unpaid, partial, paid, overdue
- Printable payment receipts
- Search and filter by tenant, room, month, and status

**Dashboard and reports**
- Summary cards: occupancy rate, total collected, total unpaid, overdue tenants, due soon
- Lists of overdue bills, bills due in the next 7 days, and recent payments
- Reports with CSV export: monthly collection, unpaid and overdue

**Tenant portal**
- Tenants see their own room (with photo), balance, bills, payment history, and receipts
- Reminders for overdue bills and bills due soon

## Tech Stack

- Frontend: React (Vite), React Router, Axios
- Backend: Node.js, Express, Multer (photo uploads)
- Database: MySQL
- Security: bcrypt, JWT

## Requirements

- Node.js (v18 or newer)
- MySQL (XAMPP or MySQL Workbench)

## Setup

### 1. Get the code

```bash
git clone [https://github.com/shaiggaAa/upa-tracker.git]
cd upa-tracker
```

### 2. Create the database

Open MySQL Workbench (or phpMyAdmin), open `database.sql`, and run the whole file. It creates the `upa_tracker` database and all seven tables.

### 3. Set up the backend

```bash
cd backend
npm install
```

Copy `.env.example` to a new file named `.env` and enter your own MySQL password:

```
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=upa_tracker
JWT_SECRET=any_long_random_text
```

Create the admin account (run once):

```bash
node createAdmin.js
```

Start the server:

```bash
node server.js
```

You should see `Server running on port 5000`. The `uploads` folder for room photos is created automatically.

### 4. Set up the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the link it prints (usually http://localhost:5173).

## Default Admin Account

- Email: `admin@upatracker.com`
- Password: `Admin123!`

Change this password before using the system for real.

## How Tenant Accounts Work

1. The admin adds a tenant record in **Tenants**, including the tenant's email.
2. The tenant registers on the Register page using the **same email**.
3. After logging in, the tenant sees only their own bills, payments, and receipts.

## Notes

- Room photos are stored in `backend/uploads` and are not included in the repository, so a fresh copy starts with no photos.
- The database is not included in the repository either. Run `database.sql` to create the tables.
- The backend must be running (port 5000) while using the frontend (port 5173).

## Folder Structure

```
upa-tracker/
├── backend/        Express API, database connection, uploads
├── frontend/       React app
├── database.sql    Database setup
└── README.md
```