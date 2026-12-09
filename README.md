# DigiLocker Replica

A full-stack JavaScript personal document vault implementing core DigiLocker-inspired workflows, Role-Based Access Control (RBAC), layered security controls, and a SQLite + Prisma backend.

> **Disclaimer:** Document verification in this project is an **internal simulated demo status** only and does not represent official government verification.

## Roles & Permissions
| Role | Permissions |
| --- | --- |
| `USER` | Upload, view, download, and delete own documents; share via temporary read-only links or explicitly with a Verifier; submit reports |
| `VERIFIER` | View documents explicitly shared with them and perform permitted verification operations (`VERIFIED` / `UNVERIFIED`) |
| `ADMIN` | Manage user accounts (roles, suspension), investigate submitted reports, and manage system-level share records & audit logs |

## Tech Stack
- **Frontend:** React 19, React Router, Vite, Lucide Icons
- **Backend:** Node.js, Express
- **Database & ORM:** SQLite + Prisma ORM
- **Validation & Security:** Zod, JWT (`jsonwebtoken`) with server-side logout revocation, `bcrypt`, Multer (with MIME, extension, and magic-byte validation), Helmet, CORS, `express-rate-limit`

## Quick Start

### 1. Backend
```bash
cd server
npm install
npx prisma migrate dev
npm run seed
npm run dev
```
Runs API on `http://localhost:5000`.

Seeded demo accounts (password `DemoUser@123`):
- **User A (`USER`):** `demo@digilocker.local` (includes Driving Licence dummy, Aadhaar replica, Degree certificate, Utility receipt PNG)
- **User B (`USER`):** `userb@digilocker.local`
- **Verifier (`VERIFIER`):** `verifier@digilocker.local`
- **Admin (`ADMIN`):** `admin@digilocker.local`

### 2. Frontend
```bash
cd client
npm install
npm run dev
```
Runs Vite app on `http://localhost:5173` (proxying `/api` to `http://localhost:5000`).

### 3. Tests & Build
```bash
cd server && npm test
cd client && npm run build
```

## Architecture Diagrams
- [Architectures Overview](./Architectures/README.md)
- [Project Architecture (DigiLocker Replica)](./Architectures/project-architecture.md)
- [Official DigiLocker Architecture & Security (MeitY / NeGD)](./Architectures/official-digilocker-architecture.md)
