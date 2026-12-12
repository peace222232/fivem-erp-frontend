# FIVEM SHIPPING – NVOCC ERP (Frontend)

React 18 + Vite + Tailwind CSS + React Router + Axios, with Shadcn-style UI components. Deploys to **Vercel**.

The API lives in the separate backend repository (Express + MongoDB, deployed on Render).

## Run locally

```bash
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev              # http://localhost:5173
```

Sign in with the Admin account created by the backend's `npm run seed:admin`.

## What's in Phase 1

- **Login:** JWT sign-in. Admin and Staff roles.
- **Layout:** dark navy sidebar, top bar and content area.
- **Dashboard:** KPI cards (Total Bookings, Active BLs, Total Customers, Total Vessels), Recent Bookings table and a bookings chart.
- **Client, Consignee and Vessel Masters:** add, edit and delete, with search and pagination.
- **Vessel Excel import and export:**
  - **Import Excel** (Admin only) reads an `.xlsx`, `.xls` or `.csv` file, up to 5,000 rows. It shows a preview with a status for every row before saving anything, imports only the valid rows, and lets you download the skipped rows with the reason for each.
  - **Download template** gives an empty Vessel Code / Vessel Name / IMO Code sheet.
  - **Export** downloads all vessels in the same format.
  - Excel files are handled by SheetJS, installed from its official CDN (`cdn.sheetjs.com`) because the npm registry copy is outdated. It loads only when someone imports or exports.
  - Admin only: delete records, and set or reset the customer portal password.
  - Indian checks: GST state list with automatic State Code, and PAN, Pincode and GSTIN formats.
- Bookings, Bill of Lading, Quotations, Invoices and Employees are placeholder pages for now.

## Folder layout

```
src/
  api/          Axios instance (adds JWT, logs out on 401) and CRUD helpers
  components/   ui/ (Button, Input, Dialog, Table…) and master/ (shared master-page parts)
  context/      AuthContext
  hooks/        useMasterList (search + pagination)
  layouts/      MainLayout, Sidebar, Topbar
  lib/          utils, Indian states list, validators
  pages/        Login, Dashboard, ComingSoon, masters/*
```

## Deploy on Vercel

1. Import this repository. Vercel detects Vite (build `npm run build`, output `dist`).
2. Set the environment variable `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
3. Deploy. `vercel.json` makes page links work after a browser refresh.
4. Add the Vercel URL to the backend's `CLIENT_URL` on Render.
