# My Diary — MERN Stack Application

A private, account-based personal diary web application migrated from Spring/Thymeleaf to the **MERN** stack (MongoDB, Express, React, Node.js) according to [information.md](./information.md).

## Architecture

- **`server/`** — Node.js + Express REST API + Mongoose ODM
  - Collections: `user_data` and `diary_data` (preserving existing MongoDB collection names)
  - Server-managed sessions (`express-session` + `connect-mongo`) with `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production)
  - Session-bound CSRF token protection (`GET /api/auth/csrf` + `X-CSRF-Token` header on mutating endpoints)
  - `bcryptjs` password hashing (`select: false` on `passwordHash`, stripped from JSON serialization)
  - Strict server-side ownership enforcement on all diary routes (`/api/diaries*`)
  - Rate limiting on authentication and username-check endpoints
- **`client/`** — React 18 + Vite + React Router
  - Public landing (`/`), sign-up (`/signup`, `/signin` redirects here), login (`/login`)
  - Protected writing workspace (`/write-your-diary`) with slide-out "Your Diaries" drawer, confirmation modal for deletion, and progressive-enhancement browser speech dictation (`en-US`)
  - Route-addressable read-only entry detail view (`/diary/:id`) preserving line breaks
  - Warm pastel journal styling with reduced-motion and responsive mobile/desktop support

## Prerequisites

- Node.js 20+ (verified on v22.18.0)
- MongoDB 7+ or 8+ running locally or via deployment secret `MONGODB_URI`

## Configuration & Secrets

Copy `server/.env.example` to `server/.env` and provide environment-specific values:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/nimeshkidiary
SESSION_SECRET=replace-with-a-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
```

**Security notes:**
- Never commit `.env` files or database credentials to source control.
- Rotate any previously exposed MongoDB URI credentials from the legacy `application.properties` before production cutover.
- In production (`NODE_ENV=production`), serve over HTTPS with `COOKIE_SECURE=true` and a `SESSION_SECRET` of at least 32 characters.

## Running Locally (Windows CMD)

1. Make sure Node.js 20+ is installed and MongoDB is running locally, or update `MONGODB_URI` in `server\.env` to point to a running MongoDB instance.
2. Open Command Prompt in the project root (the folder containing `package.json`).
3. Copy the example configuration once, then edit `server\.env` if needed. Do not overwrite an existing `server\.env` that contains your settings:

```cmd
copy server\.env.example server\.env
```

4. Install dependencies:

```cmd
npm run install:all
```

5. Start the API and React development server:

```cmd
npm run dev
```

Open the app at <http://localhost:5173>. The Express API runs at <http://localhost:5000>. Press `Ctrl+C` in Command Prompt to stop the development servers.

## Running Tests & Production Build

```bash
# Run all server and client automated tests
npm test

# Build the React production bundle
npm run build
```

## Legacy Data Migration

See [docs/migration.md](./docs/migration.md) for the non-destructive audit and backfill procedure for existing `user_data` and `diary_data` records.
