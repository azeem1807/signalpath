# SignalPath

SignalPath is a full-stack Indian startup & founder discovery platform with deterministic resume extraction, explainable 100-point candidate matching, fact-grounded cold email drafting, safe test sending, and outreach tracking—built with **zero paid API dependencies**.

---

## Key Capabilities & Zero-Paid-API Architecture

SignalPath adapts the startup-discovery and personalized-outreach workflow for the Indian ecosystem using local, deterministic engines and open-source tooling:

1. **Curated Indian Startup & Founder Dataset (`server/data/startupsSeed.json`)**
   - 15 real Indian startups and 15 real founders/co-founders across four sectors: `AI/DevTools`, `B2B SaaS`, `Fintech/Infra`, and `Consumer/Health/EdTech`.
   - Every record includes a real `websiteUrl` and public `sourceUrl`. Founder contact fields use `sample-founder-<n>@example.invalid` (`emailVerificationStatus: "test_placeholder"`) so no unverified personal emails are stored or exposed.

2. **Deterministic Resume Extraction (`server/services/resumeParser.js`)**
   - Extracts plain text from uploaded `.pdf` (`pdf-parse`), `.txt`, or pasted `rawText` locally.
   - Extracts `name`, `headline`, `education`, `skills`, `projects`, `interests`, and `targetRoles`, merging them cleanly into the active candidate profile.

3. **Transparent Candidate Matching (`server/services/matchingEngine.js`)**
   - Scores every startup + founder pair from `0` to `100` across five explicit weights:
     - **Skills overlap:** `35` pts
     - **Projects & domain alignment:** `25` pts
     - **Interests & target role alignment:** `20` pts
     - **Education & early-stage builder context:** `10` pts
     - **Profile completeness / baseline signal:** `10` pts
   - Returns `{ score, breakdown, reasons }` grounded strictly in matched profile and startup/founder terms.

4. **Fact-Grounded Email Studio & Safe Test Mailer (`server/services/emailGenerator.js`, `server/services/safeMailer.js`)**
   - Generates concise (`< 150` words) emails in three tones (`builder`, `internship`, `product_note`) grounded only in observed facts (`groundedFacts`).
   - Optionally uses a local [Ollama](https://ollama.com) instance (`http://localhost:11434/api/generate`) only when `USE_OLLAMA=true`, falling back automatically to the deterministic composer if Ollama is unavailable.
   - Sends test emails only to the user's configured `testRecipientEmail` / `TEST_EMAIL_TO` (or simulates delivery locally when SMTP credentials are not configured).

5. **Outreach Pipeline Tracker (`client/src/pages/OutreachPage.jsx`)**
   - Filter by status (`all`, `drafted`, `test_sent`, `sent`, `follow_up`, `replied`), view summary counts, update statuses and follow-up notes inline, reopen any draft in the composer, or delete records.

---

## Project Structure

```text
signalpath/
├── server/
│   ├── config/
│   │   └── db.js                  # MongoDB connection + graceful localDb.json fallback
│   ├── data/
│   │   └── startupsSeed.json      # 15 curated Indian startups & 15 founders
│   ├── models/
│   │   ├── Founder.js
│   │   ├── OutreachRecord.js
│   │   ├── Startup.js
│   │   └── UserProfile.js
│   ├── routes/
│   │   ├── emailRoutes.js         # POST /api/email/generate, POST /api/email/test-send
│   │   ├── matchRoutes.js         # GET /api/matches, GET /api/founders/:id
│   │   ├── outreachRoutes.js      # GET/POST /api/outreach, PATCH/DELETE /api/outreach/:id
│   │   └── profileRoutes.js       # GET/PUT /api/profile, POST /api/profile/resume
│   ├── scripts/
│   │   └── seed.js                # Seeds MongoDB or localDb.json
│   ├── services/
│   │   ├── dataStore.js           # Unified MongoDB / localDb.json persistence helpers
│   │   ├── emailGenerator.js      # Deterministic + optional local Ollama composer
│   │   ├── matchingEngine.js      # Weighted 100-pt candidate matching & explanations
│   │   ├── resumeParser.js        # PDF/TXT/rawText extraction & profile merge
│   │   └── safeMailer.js          # Guardrailed test mailer (SMTP or dry-run simulation)
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── client/
    ├── src/
    │   ├── api/client.js          # Fetch wrapper for all /api endpoints
    │   ├── components/
    │   │   ├── EmailComposer.jsx
    │   │   ├── MatchBreakdown.jsx
    │   │   ├── Sidebar.jsx
    │   │   ├── StartupCard.jsx
    │   │   └── StateViews.jsx     # Loading skeletons, EmptyState, ErrorBanner
    │   ├── pages/
    │   │   ├── DiscoveryPage.jsx
    │   │   ├── FounderDetailPage.jsx
    │   │   ├── OutreachPage.jsx
    │   │   └── ProfilePage.jsx
    │   ├── styles/index.css       # Tailwind CSS + SignalPath design tokens
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── package.json
    └── vite.config.js             # Proxies /api -> http://localhost:5000
```

---

## Setup & Running Locally

### 1. Configure Environment Variables

Copy `server/.env.example` to `server/.env`:

```bash
cp server/.env.example server/.env
```

Default values in `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/signalpath
USE_JSON_FALLBACK=true
TEST_EMAIL_TO=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
```

> **Note:** Never commit `.env` or real credentials. `server/.env` is ignored via `.gitignore`.

### 2. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 3. Seed the Database

```bash
cd server
npm run seed
```

### 4. Start Backend & Frontend

In one terminal (API server on port `5000`):

```bash
cd server
npm run dev
```

In a second terminal (Vite dev server on port `5173`, proxying `/api` to `http://localhost:5000`):

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Storage Modes: MongoDB vs. `localDb.json` Fallback

`server/config/db.js` supports two interchangeable persistence modes through `server/services/dataStore.js`:

- **Local JSON Fallback (`USE_JSON_FALLBACK=true` or MongoDB unreachable):**
  - Persists startups, founders, active user profile, and outreach records in `server/data/localDb.json`.
  - If `USE_JSON_FALLBACK=false` and `MONGO_URI` cannot be reached (3-second selection timeout), the server logs a warning and falls back gracefully to `localDb.json` without crashing.
- **MongoDB Mode (`USE_JSON_FALLBACK=false` with a running MongoDB instance):**
  - Uses Mongoose models (`UserProfile`, `Startup`, `Founder`, `OutreachRecord`) against `MONGO_URI`.

### Optional Local Ollama Drafting

To experiment with local LLM drafting without paid APIs, run Ollama locally and start the server with:

```env
USE_OLLAMA=true
OLLAMA_MODEL=llama3.2
```

If Ollama is not running, times out, or returns an invalid/overlong response, `emailGenerator.js` falls back automatically to the deterministic composer.

---

## Safety Guardrails

- **Zero Paid API Keys:** No OpenAI, Anthropic, Gemini, Apollo, Hunter, or other paid API keys are required or stored anywhere in the repository.
- **Placeholder Founder Emails Only:** Seeded founders use `sample-founder-<n>@example.invalid` with `emailVerificationStatus: "test_placeholder"`.
- **Safe Test Mode Only:** `sendSafeTestEmail` enforces a valid test recipient (`testRecipientEmail` or `TEST_EMAIL_TO`), hard-blocks `.invalid` addresses and any email matching `startup.websiteUrl` domain or `founder.email` (unless explicitly configured as the user's `testRecipientEmail`), and prefixes SMTP test subjects with `[SignalPath Test]`.
- **No Real Founder Emails Sent:** When `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` are unset, test sends run as a clean dry-run simulation (`mode: "simulated_test_send"`) and log the record in the Outreach Tracker.
