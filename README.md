# BOQ WIZ — Frontend

React 19, TypeScript, Vite, and Tailwind CSS v4 frontend for **BOQ WIZ** (*Measure Smart. Estimate Accurately. Manage Profitably.*).

## Tech Stack

- **Framework:** React 19, TypeScript, Vite
- **Styling & UI:** Tailwind CSS v4, Lucide Icons, Recharts, Motion
- **Exports & Auth:** `exceljs`, `jspdf` / `jspdf-autotable`, Firebase Auth

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional environment configuration (`cp .env.example .env`):
   - `VITE_API_URL` — Backend API base URL (optional in dev; Vite proxies `/api` to `http://localhost:5000` by default)
3. Start development server:
   ```bash
   npm run dev
   ```
4. Type-check, build, and run unit tests:
   ```bash
   npm run lint
   npm run build
   npm test
   ```
