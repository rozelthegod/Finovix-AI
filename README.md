# FINOVIX AI — Test 4 (MongoDB + account login)

This folder is based on the supplied **test-3 (market api)** project. The existing dashboard panels, financial modules, market-candle endpoint, and Gemini Copilot endpoint have been retained. The supplied FINOVIX login-page design has been added and connected to server-side accounts.

## What changed

- MongoDB Atlas stores users, sessions, and each user's full FINOVIX state.
- Sign-up and sign-in use a 10-digit Indian mobile number and password.
- Passwords are salted and hashed on the server with Node.js `scrypt`; passwords are never stored in the browser or database as plain text.
- Authentication uses random opaque session tokens in `HttpOnly`, `SameSite=Lax` cookies. In production, cookies are marked `Secure`.
- The application data API always scopes records to the authenticated user. The client cannot choose another user's ID.
- Existing `localStorage` data under `finovix.v2` is imported once if the signed-in user has no MongoDB state yet.
- FinoChat still uses the Gemini API. When the user enables FINOVIX summary sharing, the server builds the aggregate summary from that user's MongoDB record instead of trusting a summary posted by the browser.
- The Market Candles endpoint and market panel remain in the app.
- Guest workspaces expire after 24 hours. Guest mode is for demos only; create an account to keep records.

## Requirements

- Node.js 20.19+ (Node 22 LTS recommended)
- npm
- MongoDB Atlas database or a reachable MongoDB deployment
- Optional Gemini API key from Google AI Studio

## Configure MongoDB Atlas

1. Create a MongoDB Atlas deployment.
2. Create a database user with read/write permissions only for the FINOVIX database.
3. Add your hosting provider's outbound IP range to the Atlas Network Access list. Avoid `0.0.0.0/0` for production.
4. In Atlas, choose **Connect → Drivers → Node.js** and copy the connection URI.
5. URL-encode reserved characters in the database user's password if necessary.

## Run locally

1. Open this `FINOVIX` folder in a terminal.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DB`, and optionally `GEMINI_API_KEY`.
4. Start the server:

   ```bash
   node --env-file=.env server.ts
   ```

5. Open `http://localhost:3000/login.html`.
6. Choose **Create account**, enter your name, Indian mobile number, and password (minimum 8 characters). This creates your first real login credential. There is no shared or hard-coded admin password.

## Cloud deployment (Vercel, Render, Railway, Fly.io, VPS, etc.)

1. Deploy this folder as a Node.js web service.
2. Set the start command to `npm start`.
3. Set environment variables in the hosting provider's secret/environment settings:
   - `MONGODB_URI` — Atlas connection string
   - `MONGODB_DB` — `finovix` (or your chosen database name)
   - `GEMINI_API_KEY` — optional Gemini key
   - `NODE_ENV` — `production`
   - `COOKIE_SECURE` — `true`
   - `HOST` — `0.0.0.0` (default)
   - `PORT` — provided by the hosting platform (the server reads it automatically)
4. Use HTTPS. The session cookie is `Secure` in production.
5. Configure Atlas Network Access for the host's outbound IPs and keep database credentials out of source control.

For Vercel, add `MONGODB_URI` and `MONGODB_DB` under **Project Settings → Environment Variables**, then redeploy. Add `GEMINI_API_KEY` if FinoChat should be enabled. Vercel does not upload your local `.env` file. The Vercel `server.ts` entrypoint starts listening immediately while MongoDB initializes; requests receive a clear `503` response if the database configuration is missing or cannot connect.

The server listens on `0.0.0.0` for cloud platforms. No frontend CORS configuration is needed because the app and APIs are same-origin. Mutating requests validate the browser Origin header.

## MongoDB collections

- `users`: account profile, mobile number, and server-side password hash/salt
- `sessions`: hashed session token and expiry (TTL index)
- `user_data`: one FINOVIX application-state document per user (transactions, budgets, goals, plans, assets and theme)

The selected Option A stores each user's complete app state in one MongoDB document. The backend validates size and shape before writes. This is the lightest migration from the original FINOVIX state object and can later be split into separate collections if the product grows.

## Security notes and current limitations

- Do not include `.env` in ZIPs, Git, or static hosting. The `.env.example` contains placeholders only.
- Rotate any API key that was ever committed or shared in a project archive.
- Account recovery is intentionally not enabled yet: secure phone OTP reset requires an SMS provider and verification workflow. The **Forgot password?** control explains this instead of silently resetting credentials.
- Guest sessions and guest records are temporary and expire after 24 hours.
- This is a deployment-ready MVP foundation, not a completed third-party security audit. Add monitoring, backups, a documented privacy policy, data export/deletion workflows, and formal rate limiting at the edge before a broad public launch.
- MongoDB Atlas encrypts data at rest according to the configured Atlas tier; use HTTPS/TLS in transit and least-privilege database credentials.

## Useful commands

```bash
npm run check
npm start
```
