# CareSync Server — Express 5 & MongoDB Backend API

Production-style REST API for **CareSync**, built with **Node.js (ES Modules)**, **Express 5**, **MongoDB Native Driver**, **Better Auth JWT/JWKS verification (`jose`)**, **Zod**, **Helmet**, **CORS**, **Rate Limiting**, **SSLCommerz Sandbox**, and **Google Gemini (`@google/genai`)**.

## Key Technical Highlights
1. **MongoDB Aggregation (`GET /api/analytics/operator` & `/api/v1/analytics/admin`)**: `$match`, `$group`, `$project` pipelines.
2. **Double-Booking Prevention**: Atomic `findOneAndUpdate` slot locks + partial unique index `unique_active_slot_booking` + overlap checks + expired reservation auto-release.
3. **Role-Based JWT/JWKS Middleware**: `verifyAuth` validates signature, issuer, audience, expiry & live MongoDB role/status; `authorizeRoles` enforces `admin` / `operator` / `user`.
4. **Compound Filtering & Pagination (`GET /api/v1/doctors`)**: server-side search, department, location, fee range, rating, experience, sort, `skip()`, `limit()`.
5. **Ready-to-Activate SSLCommerz**: Add `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` in your environment and redeploy — checkout activates automatically without code changes.

## Environment Variables (`.env` — names only)
```
PORT=
NODE_ENV=
CLIENT_URL=
MONGODB_URI=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
GEMINI_API_KEY=
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
SSLCOMMERZ_IS_LIVE=
```

## Scripts
```bash
npm install
npm run dev      # Start with nodemon
npm start        # Production start
npm run seed     # Seed demo departments, clinics, doctors, slots & accounts
```

## Main API Routes (`/api/v1`)
- `GET /health`
- `GET /doctors`, `GET /doctors/featured`, `GET /doctors/:id`, `GET /doctors/me`, `POST|PATCH /doctors/profile`
- `GET|POST|PATCH|DELETE /departments`, `GET /clinics`
- `GET /slots/doctor/:doctorId`, `GET /slots/me`, `POST|PATCH|DELETE /slots`
- `POST /appointments`, `GET /appointments/patient`, `GET /appointments/operator`, `PATCH /appointments/:id/cancel|status`
- `POST /payments/initiate|success|fail|cancel|ipn`, `GET /payments/my-history|transactions/:id`
- `POST /prescriptions`, `GET /prescriptions/my|appointment/:id`, `PATCH /prescriptions/:id`
- `GET /analytics/operator` (also aliased at `/api/analytics/operator`), `GET /analytics/admin`
- `POST /ai/chat`
- `GET|POST|DELETE /saved-doctors`, `POST /contact`
- `/admin/users|doctors|appointments|payments|support-tickets`
