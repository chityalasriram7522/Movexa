# Movexa — Smart Multi-Partner Vehicle Booking Platform

Movexa is a full-stack, multi-partner vehicle booking web application featuring a two-folder monorepo architecture:

- **`Movexa/`** — Next.js App Router (TypeScript, Tailwind CSS, Auth.js v5, Redux Toolkit, Leaflet + OSRM + Geoapify, Razorpay, Cloudinary, ZEGOCLOUD Video KYC, Google Gemini AI quick-reply chat, Recharts). Designed for Vercel deployment.
- **`socket-server/`** — Standalone Node.js + Express + Socket.io + Mongoose real-time server for driver GPS presence, ride room tracking, REST-to-Socket event bridging, and live chat. Designed for Render deployment.

---

## Architecture Overview

### 1. `Movexa/` (Frontend & Next.js Backend)
- **Database Models (`src/models/`)**: `User` (2dsphere geospatial index), `Vehicle`, `PartnerDocs`, `PartnerBank`, `Booking`, `ChatMessage`.
- **Auth & Role Protection**: Auth.js v5 (`next-auth@beta`) with Google OAuth + Credentials + 6-digit Gmail OTP verification (`nodemailer`), 10-day JWT sessions, and `src/proxy.ts` role-based guards (`/admin/*`, `/partner/*`).
- **Customer Flow**:
  - `/user/book`: 4-step animated booking form with Geoapify Autocomplete & Reverse Geocoding.
  - `/user/search`: Interactive Leaflet `SearchMap` (`ssr: false`) with draggable markers, OSRM routing, and `$near` 10km geospatial vehicle matching.
  - `/user/checkout`: Real-time driver acceptance state machine, Cash on Drop or Razorpay Checkout (`HMAC-SHA256` verification + 10%/90% fare split).
  - `/user/ride/[id]` & `/user/bookings`: Live GPS route tracking, OTP verification progression, AI-assisted `RideChat`, and ride history.
- **Partner Flow**:
  - `/partner/onboarding/{vehicle,documents,bank,pricing}`: 8-step partner onboarding including Cloudinary uploads, Admin document review, ZEGOCLOUD 1-on-1 Video KYC, and pricing setup.
  - `/partner/pending-requests`, `/partner/bookings`, `/partner/active-ride`: Real-time Socket.io ride dispatch, live GPS broadcasting, Pickup/Drop OTP verification, and 7-day Recharts earnings analytics.
- **Admin Dashboard (`/`)**:
  - Vendor approval pie chart, 7-day platform commission bar chart, document review queue, live ZEGOCLOUD Video KYC console, and final vehicle/pricing approval queue.

### 2. `socket-server/` (Realtime Server)
- `POST /emit`: REST-to-Socket bridge used by Next.js API routes (`new-booking`, `accept-booking`, `reject-booking`, `ride-started`, `ride-completed`, KYC updates).
- Socket events: `identity`, `update-location`, `join-ride`, `driver-location-update`, `chat-message`, `disconnect`.

---

## Local Development Setup

### 1. Start the Realtime Server (`socket-server/`)
```bash
cd socket-server
cp .env.example .env
npm install
npm run dev
```

### 2. Start the Next.js App (`ridex/`)
```bash
cd Movexa
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.
