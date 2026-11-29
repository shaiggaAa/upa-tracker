# Upa Tracker

**A Web-Based Boarding House Rent and Billing Management System**

[BSIT-3A] | [Castro, Ronin C.] | [Technological University of the Philippines]

## Problem

Many boarding house owners still record rent, water, and electricity payments in notebooks or chat messages. This leads to missed or late collections, disputes over how much a tenant owes, lost receipts, and no clear view of which rooms are vacant. Tenants also have no easy way to check their balance or payment history.

## Features

- Login with separate access for **admin** (landlord) and **tenant**
- Tenant registration with a Terms and Conditions agreement
- Activity logs of logins, registrations, and record changes
- CRUD for rooms, tenants, bills, and payments
- Monthly bill generation (rent, water, electricity, other charges)
- Payment recording with automatic status: unpaid, partial, paid, overdue
- Room status updates automatically from active tenants
- Search and filters on rooms, tenants, and bills
- Admin dashboard: occupancy rate, total collected, total unpaid, overdue tenants
- Reports with CSV export (monthly collection, unpaid and overdue)
- Tenant portal where tenants view their own balance, bills, and payments

## Tech Stack

- Frontend: React (Vite), React Router, Axios
- Backend: Node.js, Express
- Database: MySQL
- Security: bcrypt password hashing, JWT authentication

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

Open MySQL Workbench (or phpMyAdmin), open `database.sql`, and run the whole file.

### 3. Set up the backend

```bash
cd backend
npm install
```

Copy `.env.example` to a new file named `.env` and put in your own MySQL password:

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

## Tenant Accounts

1. The admin adds a tenant record in **Tenants** (including the tenant's email).
2. The tenant registers on the Register page using the **same email**.
3. After logging in, the tenant sees their own bills and payments.

## Folder Structure

```
upa-tracker/
├── backend/    Express API, database connection
├── frontend/   React app
└── database.sql
```