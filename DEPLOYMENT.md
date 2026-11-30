# Movexa Production Deployment Guide 🚀

Movexa consists of two lightweight cloud services:
1. **Frontend & Next.js APIs (`ridex`)** ➔ Deploy to **[Vercel](https://vercel.com)** (Zero-config Next.js host)
2. **Real-time WebSockets (`socket-server`)** ➔ Deploy to **[Render](https://render.com)** or **[Railway](https://railway.app)** (Persistent Node.js WebSockets)
3. **Database** ➔ Already hosted on **MongoDB Atlas** in the cloud.

---

## Step 1: Deploy `socket-server` to Render (Free Web Service)

1. Sign in to **[dashboard.render.com](https://dashboard.render.com)** (Sign in with your GitHub account).
2. Click **New +** ➔ **Web Service**.
3. Select your repository: **`chityalasriram7522/Movexa`**.
4. Fill in the settings:
   - **Name**: `movexa-socket-server`
   - **Region**: Singapore or closest to you (e.g. Frankfurt / Oregon)
   - **Root Directory**: `socket-server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`
   - **Instance Type**: `Free`
5. Under **Environment Variables**, add:
   - `PORT` = `4000`
   - `NODE_ENV` = `production`
   - `NEXT_BASE_URL` = `*`
   - `SOCKET_INTERNAL_SECRET` = *(Copy from your .env.local)*
   - `MONGODB_URI` = *(Copy from your .env.local)*
6. Click **Deploy Web Service**.
7. Copy your Render URL once deployed (e.g., `https://movexa-socket-server.onrender.com`).

---

## Step 2: Deploy Next.js Web App (`ridex`) to Vercel

1. Sign in to **[vercel.com](https://vercel.com)** (Sign in with your GitHub account).
2. Click **Add New...** ➔ **Project**.
3. Select your GitHub repository: **`Movexa`** (`chityalasriram7522/Movexa`).
4. In **Project Configuration**:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: Click *Edit* and select **`ridex`**.
5. Under **Environment Variables**, add the keys from your local `ridex/.env.local`:

| Key | Description |
|---|---|
| `MONGODB_URI` | Your MongoDB Atlas Connection String |
| `AUTH_SECRET` | Auth.js secret key |
| `AUTH_TRUST_HOST` | `true` |
| `NEXTAUTH_URL` | `https://<your-project-name>.vercel.app` *(update with your Vercel URL)* |
| `NEXT_PUBLIC_SOCKET_URL` | `https://movexa-socket-server.onrender.com` *(from Step 1)* |
| `SOCKET_SERVER_URL` | `https://movexa-socket-server.onrender.com` *(from Step 1)* |
| `SOCKET_INTERNAL_SECRET` | Shared secret key for socket bridge |
| `AUTH_GOOGLE_ID` | Google OAuth Client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth Client Secret |
| `GMAIL_USER` | Gmail address for OTPs |
| `GMAIL_PASS` | Gmail 16-character App Password |
| `NEXT_PUBLIC_GEOAPIFY_API_KEY` | Geoapify API key for map tiles & routing |
| `GEMINI_API_KEY` | Google Gemini API key for AI chat replies |

6. Click **Deploy**.
7. Vercel will build and launch your live production website in under 2 minutes!

---

## Step 3: Google OAuth Authorized Redirect URI (Final Touch)
In your Google Cloud Console for OAuth:
- Add Authorized JavaScript Origin: `https://<your-project-name>.vercel.app`
- Add Authorized Redirect URI: `https://<your-project-name>.vercel.app/api/auth/callback/google`
