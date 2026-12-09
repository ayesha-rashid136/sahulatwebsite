# Sahulat (FemHack 2026) - brown & white services platform

## Run
1. MongoDB running locally (or Atlas URI).
2. `cd server && cp .env.example .env && npm install && npm run seed && npm start`
3. `cd client && cp .env.example .env && npm install && npm run dev` -> http://localhost:5173

Seeded logins (password `Sahulat@123`): admin@sahulat.pk, customer@sahulat.pk, provider@sahulat.pk
Admin sign-up needs the invite code from `server/.env` (ADMIN_INVITE_CODE).

## Architecture
React/Vite/Tailwind (client) --Axios REST + JWT--> Express API --Mongoose--> MongoDB
Client <--Socket.IO (JWT handshake)--> Express (rooms: `u:<userId>`, `providers`)
Provider documents: Multer -> `server/uploads/` (swap for Cloudinary if required).

## Core tasks covered
Auth+RBAC, provider verification, booking lifecycle (SH-2026-0001, append-only history), Socket.IO live updates + stored notifications, wallet with Idempotency-Key, receipts, admin dashboard.
## Not included (be honest in your viva)
Stretch goals (QR, reviews, CSV/PDF, calendar), Cloudinary, Postman collection, architecture diagram image. Declare the AI tools you used here.
