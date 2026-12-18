# SMART RTI – AI-Powered RTI Application Assistant

> *Making the Right to Information process easier through Artificial Intelligence.*

A full-stack **React.js + Node.js/Express + MongoDB (with automatic local JSON fallback) + Provider-Independent LLM** web application designed around the **Right to Information Act, 2005**.

> **Scope & Responsible Use Disclaimer:** SMART RTI is a **drafting and guidance assistant only**. It does **not** submit RTI applications on your behalf, guarantee live official portal status, or replace official legal guidance. Every AI-generated draft or summary must be reviewed by the citizen and submitted through the appropriate official channel (e.g., [rtionline.gov.in](https://rtionline.gov.in) or your State RTI portal).

---

## Table of Contents
1. [One-Tap Launch (Windows)](#one-tap-launch-windows)
2. [End-to-End System Workflow](#end-to-end-system-workflow)
3. [System Architecture](#system-architecture)
4. [Detailed Module Workflows (All 10 Modules)](#detailed-module-workflows-all-10-modules)
5. [User Journey & Practical Sample Output](#user-journey--practical-sample-output)
6. [Developer Setup & Run Workflow](#developer-setup--run-workflow)
7. [Environment Configuration (MongoDB & LLM Providers)](#environment-configuration-mongodb--llm-providers)
8. [REST API Reference](#rest-api-reference)
9. [Security & Validation Workflow](#security--validation-workflow)
10. [Testing & Evaluation Workflow (Slide 9)](#testing--evaluation-workflow-slide-9)
11. [Seeded Demo Accounts](#seeded-demo-accounts)
12. [Project Structure](#project-structure)

---

## One-Tap Launch (Windows)

Double-click **[Start-SMART-RTI.bat](Start-SMART-RTI.bat)** in the project root folder!

What the batch file does automatically:
1. Checks that **Node.js** is installed.
2. Installs `server` and `client` npm packages automatically if `node_modules` is missing.
3. Builds the React frontend (`client/dist`) automatically if it has not been built yet.
4. Checks if the server is already listening on `http://localhost:5000`:
   - If **already running**, it opens `http://localhost:5000` in your default browser right away.
   - If **not running**, it starts the SMART RTI server, waits until it is ready, and opens `http://localhost:5000` automatically.
5. Closing the launcher command window stops the server cleanly (or press `Ctrl + C`).

---

## End-to-End System Workflow

```mermaid
flowchart LR
    A["Citizen Input (EN / HI)"] --> B["React.js Frontend"]
    B --> C["Express REST API"]
    C --> D{"Validation & Auth"}
    D -->|Valid| E["Service Layer"]
    D -->|Invalid / Unauth| F["Clear Error & Retry Guidance"]
    E --> G["LLM Adapter (Gemini / OpenAI / Built-in)"]
    E --> H["MongoDB / JSON Fallback"]
    E --> I["PDFKit / DOCX / Reply Parser"]
    G --> J["Validated Editable Draft / Summary"]
    J --> B
    B --> K["Review, Edit, Save & Export PDF/DOCX"]
    K --> L["Citizen Submits on Official RTI Portal"]
```

### Core Request Lifecycle
```text
User Input (Plain English or Hindi)
  → React.js Frontend (Create RTI / Chatbot / Reply Analyzer / First Appeal)
  → Node.js + Express API (Auth, Validation, Rate Limit, File Checks)
  → Service Layer (Provider-Independent LLM Adapter + Export + Extraction)
  → Database Layer (MongoDB via Mongoose, or server/data/db.json fallback)
  → Validated Response + Quality Checklist
  → Live Editable Draft Preview
  → Save to User Dashboard / Export Latest Edited PDF or DOCX
  → Manual External Submission via Official Channel
```

---

## System Architecture

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router, Lucide Icons | Responsive civic-tech UI, split-view drafting studio, bilingual EN/HI toggle, live preview & quality checker |
| **Backend API** | Node.js, Express.js | REST endpoints, middleware, JWT authentication, role-based access control (citizen/admin), rate limiting |
| **Database** | MongoDB (Mongoose) with automatic local JSON fallback (`server/data/db.json`) | Users, applications/appeals, analyzed reply documents, chat history, verified departments, usage logs |
| **AI Service Layer** | Provider-independent adapter (`server/services/llmService.js`) | Switch seamlessly between **Gemini API**, **OpenAI API**, or the **Built-in bilingual RTI engine** |
| **Document Layer** | `pdfkit`, `docx`, `pdf-parse`, `multer` | Export edited drafts to PDF (with Devanagari font auto-detection on Windows) & DOCX; extract text from uploaded `.pdf` / `.txt` replies |

---

## Detailed Module Workflows (All 10 Modules)

### Core Modules
1. **AI RTI Generator (`/create`)**
   - Input: Department, location, time period, language (`en` / `hi`), applicant details, optional BPL flag, and plain-language description.
   - Process: Validates required fields → calls LLM adapter → formats formal Section 6(1) letter with numbered existing-record requests, Rs. 10 fee (or BPL exemption), 30-day Section 7(1) timeline, and Section 6(3) transfer clause.
   - Output: Fully editable draft preview + provider badge + live Quality Checker score.

2. **Multilingual Assistant (`EN` / `हिंदी`)**
   - Accepts English or Hindi (Devanagari) input and generates applications, First Appeals, and chatbot answers in the selected language.
   - Windows Hindi PDF exports automatically load `C:\Windows\Fonts\NIRMALA.TTF` (or custom `HINDI_FONT_PATH`) so Devanagari characters render cleanly.

3. **Query Improver**
   - Inspects user description for missing location, missing time period, overly vague wording, or opinion/"why" questions.
   - Returns targeted **clarification questions**, specific record suggestions under Section 2(f), and a one-click **"Apply Improved Framing"** button.

4. **Quality Checker**
   - Runs automatically as the user generates or edits a draft (real-time debounced check).
   - Evaluates **9 criteria**: PIO addressee, RTI Act 2005 reference, department specified, ≥2 numbered points, date/period range, avoids "why"/opinions, sufficient context, applicant name & address, and fee / Section 6(3) clause.
   - Displays percentage score, grade (`Excellent` / `Good` / `Needs Refinement` / `Incomplete`), and actionable tips for failed checks.

### Advanced Modules
5. **RTI Chatbot (`/chatbot`)**
   - Answers process questions (fees, BPL exemption, 30-day & 48-hour timelines, Section 2(f), Section 8 exemptions, Section 6(3) transfer, how to file, First/Second Appeal).
   - Grounded in verified RTI Act, 2005 reference material (`server/data/seedData.js`) with explicit statutory section badges on every answer.
   - Chat history is persisted for signed-in users.

6. **Department Recommender (`/departments` & inside `/create`)**
   - Matches user topic keywords and location against the verified public authority directory (editable by Admin).
   - Ranks likely authorities and lets citizens jump directly to **Create RTI** with the department pre-filled.

7. **Reply Analyzer (`/reply-analyzer`)**
   - Input: Upload a `.pdf` or `.txt` reply (max **5 MB**) OR paste reply text.
   - Security gate: Rejects unsupported file extensions (`415`) and oversized files (`413`) safely.
   - Extraction & Analysis: Extracts text → detects outcome type (`Information Provided`, `Partial / Records Not Held`, `Transferred (Section 6(3))`, `Additional Fee Requested (Section 7(3))`, `Denied / Exemption Cited`) → explains detected legal sections (`8(1)(j)`, `8(1)(h)`, `8(1)(d)`, `8(1)(g)`, `2(f)`, `6(3)`, `7(3)`, `Section 11`, `19(1)`) → extracts dates & amounts → recommends next steps and offers a direct link to the **First Appeal Helper** when denied or incomplete.

8. **First Appeal Draft Helper (`/first-appeal`)**
   - Input: Original RTI date, acknowledgement number, PIO response date (if any), ground for appeal, original request summary, appellant details, and language (`en` / `hi`).
   - Output: Editable **Section 19(1)** First Appeal draft ready to save to the tracker or export as PDF/DOCX.

### Platform Modules
9. **User Dashboard & Tracker (`/dashboard`)**
   - Requires JWT authentication (blocks private data when unauthenticated).
   - Displays summary stats (`Total Saved`, `Ready / Drafts`, `Submitted Externally`, `First Appeals`).
   - Supports search, status filtering, manual status updates (`Draft`, `Reviewed & Ready`, `Submitted Externally`, `Reply Received`, `First Appeal Drafted`, `Closed`), edit in studio, delete, and latest-edited PDF/DOCX export.

10. **Admin Dashboard (`/admin`)**
    - Strictly protected by `admin` role RBAC (`401` if unauthenticated, `403` if citizen).
    - Manages verified department records (Add / View / Delete) powering the Department Directory & Recommender.
    - Displays real-time platform metrics: total users, drafts & appeals, verified departments, API success rate, average response time, active database mode (`mongodb` / `json`), and active LLM provider/model.

---

## User Journey & Practical Sample Output

1. **Open the App** (`http://localhost:5000` via `Start-SMART-RTI.bat`).
2. **Explore or Load Sample:** Open **Create RTI** → click **Load EN Sample** (or **हिंदी उदाहरण लोड करें**).
3. **Sample Input:**
   > *"Please provide information about road repair work in my area, including the work order, contractor, dates and expenditure."*
4. **Generated Draft (Editable):**
   ```text
   To,
   The Public Information Officer,
   Municipal Corporation / Nagar Nigam,
   Bhopal, Madhya Pradesh

   Subject: Request for information under the RTI Act, 2005

   Please provide the following existing records relating to road repair work during April 2025 to March 2026:
   1. Copy of the approved work order and administrative sanction.
   2. Name of the contractor / executing agency.
   3. Recorded start date and completion status.
   4. Copies of bills and expenditure records.
   5. Copy of the inspection or completion report, if available.
   ```
5. **Review & Check Quality:** Edit any line directly in the right-hand editor and verify the live Quality Checker score.
6. **Save & Export:** Click **Save Draft** (to track in *My Applications*) and export the **latest edited version** as **PDF** or **DOCX**.
7. **Submit Officially & Track:** Submit through `rtionline.gov.in` / State portal / post, then update your status manually in *My Applications*.
8. **Follow Up:** If a reply arrives, upload it to **Reply Analyzer**; if overdue (>30 days) or wrongly denied, prepare a **First Appeal**.

---

## Developer Setup & Run Workflow

```bash
# 1. Install backend and frontend dependencies
npm run install:all

# 2. Run automated functional tests (Slide 9 test suite)
npm test

# 3. Build React frontend for production (outputs to client/dist)
npm run build

# 4. Start production server (serves API + built UI on http://localhost:5000)
npm start

# Optional: Run backend (port 5000) + Vite HMR frontend (port 5173) together
npm run dev
```

---

## Environment Configuration (MongoDB & LLM Providers)

Copy `.env.example` to `server/.env` and customize any value:

```env
PORT=5000
JWT_SECRET=change-this-to-a-long-random-secret-in-production
CLIENT_ORIGIN=http://localhost:5173

# MongoDB (optional — falls back to server/data/db.json automatically)
MONGODB_URI=

# LLM Provider: auto | gemini | openai | builtin
LLM_PROVIDER=auto
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

# Optional custom Devanagari TTF font for Hindi PDF exports
HINDI_FONT_PATH=

# Upload size limit (MB)
MAX_UPLOAD_SIZE_MB=5
```

---

## REST API Reference

| Area | Method & Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | Server status, DB mode & active LLM provider |
| Auth | `POST /api/auth/register` | Public | Register a new citizen account |
| Auth | `POST /api/auth/login` | Public | Authenticate & receive JWT token |
| Auth | `GET /api/auth/me` | JWT | Fetch current user profile |
| Auth | `PUT /api/auth/profile` | JWT | Update user profile details |
| AI | `GET /api/ai/provider-status` | Public | Active LLM provider & model metadata |
| AI | `POST /api/ai/generate-draft` | Optional | Generate structured EN/HI RTI draft |
| AI | `POST /api/ai/improve-query` | Optional | Clarification tips & record framing |
| AI | `POST /api/ai/quality-check` | Optional | Score & checklist for current draft |
| AI | `POST /api/ai/recommend-department` | Optional | Match issue to verified public authorities |
| AI | `POST /api/ai/first-appeal` | Optional | Generate Section 19(1) First Appeal draft |
| AI | `POST /api/ai/chat` | Optional | RTI Act 2005 chatbot query |
| AI | `GET /api/ai/chat/history` | Optional | Saved chat history for signed-in user |
| AI | `POST /api/ai/export-preview` | Optional | Export live edited draft as PDF or DOCX |
| Apps | `GET /api/applications` | JWT | List user's saved drafts & appeals |
| Apps | `POST /api/applications` | JWT | Save a new draft or appeal |
| Apps | `GET /api/applications/:id` | JWT | Read a specific private application |
| Apps | `PUT /api/applications/:id` | JWT | Edit draft content or update status |
| Apps | `DELETE /api/applications/:id` | JWT | Delete a saved application |
| Apps | `GET /api/applications/:id/export?format=pdf\|docx` | JWT | Export latest saved/edited version |
| Replies | `POST /api/replies/analyze` | Optional | Upload `.pdf`/`.txt` or paste reply text |
| Replies | `GET /api/replies/history` | JWT | User's analyzed reply documents |
| Depts | `GET /api/departments` | Public | Verified public authority directory |
| Depts | `GET /api/departments/knowledge-base` | Public | Verified RTI Act 2005 reference guide |
| Admin | `GET /api/admin/metrics` | Admin | Usage analytics, latency & health metrics |
| Admin | `POST /api/admin/departments` | Admin | Add a verified department |
| Admin | `PUT /api/admin/departments/:id` | Admin | Update a verified department |
| Admin | `DELETE /api/admin/departments/:id` | Admin | Remove a verified department |

---

## Security & Validation Workflow

- **Password Hashing:** `bcryptjs` with salt rounds (`10`).
- **Session Auth:** Signed JWT tokens (`7d` expiry) verified on every private route.
- **Role-Based Access Control:** Admin routes enforce `role === 'admin'` (`403 Forbidden` for non-admin users).
- **Safe File Uploads:** `multer` memory storage with strict extension & MIME filtering (`.pdf`, `.txt` only) and `MAX_UPLOAD_SIZE_MB` size cap (default 5 MB).
- **Rate Limiting:** `express-rate-limit` on `/api` routes to protect against abuse.
- **Graceful AI Failure Handling:** When an external LLM fails or is unavailable, the API returns a `503` with `retryable: true` and the frontend displays a **Retry** button **without clearing the user's input**.

---

## Testing & Evaluation Workflow (Slide 9)

Run `npm test` to execute [server/tests/api.test.js](server/tests/api.test.js):

| Test Case | Scenario | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| TC1 | Valid English input | Generates structured English draft (quality ≥ 80%) | Automated & Passing |
| TC2 | Valid Hindi input | Generates structured Hindi Devanagari draft | Automated & Passing |
| TC3 | Missing required fields | Returns `400` with missing field list & validation guidance | Automated & Passing |
| TC4 | Vague / "why" request | Returns clarification questions & suggested existing records | Automated & Passing |
| TC5a | Unsupported file (`.exe`) | Rejected safely with `415 UNSUPPORTED_FILE_TYPE` | Automated & Passing |
| TC5b | Oversized file (`> 5 MB`) | Rejected safely with `413 FILE_TOO_LARGE` | Automated & Passing |
| TC6 | LLM unavailable | Returns retryable `503 LLM_UNAVAILABLE` preserving user input | Automated & Passing |
| TC7 | Unauthorized / non-admin access | Private routes return `401`; admin routes return `401`/`403` | Automated & Passing |
| TC8 | Edited draft export | Saves edit and exports valid latest PDF (`%PDF`) & DOCX (`PK`) | Automated & Passing |
| Extra | Reply Analyzer | Detects Section `8(1)(j)` denial & recommends First Appeal | Automated & Passing |
| Extra | Department Recommender & Admin | Ranks Municipal Corp for road repair; returns admin metrics | Automated & Passing |

*(Latest run: **12 / 12 tests passed**.)*

---

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Citizen** | `citizen@smartrti.demo` | `Citizen@123` |
| **Admin** | `admin@smartrti.demo` | `Admin@123` |

*(Quick-fill buttons for both demo accounts are available inside the Sign In modal.)*

---

## Project Structure

```text
mejor project/
├── Start-SMART-RTI.bat        # Single-tap Windows launcher (installs, builds, starts, opens browser)
├── README.md                  # Complete workflow & documentation
├── .env.example               # Sample environment configuration
├── package.json               # Root scripts (dev, start, build, test, install:all)
├── scripts/
│   └── dev.js                 # Runs backend + frontend dev servers together
├── server/
│   ├── index.js               # Express entry point & SPA static server
│   ├── config/
│   │   ├── env.js             # Centralized environment configuration
│   │   └── db.js              # Unified MongoDB + local JSON fallback repository
│   ├── data/
│   │   └── seedData.js        # Verified departments & RTI Act 2005 knowledge base
│   ├── models/
│   │   └── mongooseModels.js  # Mongoose schemas for all collections
│   ├── middleware/
│   │   └── auth.js            # JWT & RBAC middleware
│   ├── services/
│   │   ├── llmService.js      # Provider-independent LLM adapter (Gemini/OpenAI/Built-in)
│   │   ├── exportService.js   # PDF (Devanagari font aware) & DOCX export service
│   │   └── replyService.js    # Safe PDF/TXT extraction service
│   ├── routes/
│   │   ├── auth.js            # Register, login, profile
│   │   ├── applications.js    # Private CRUD & PDF/DOCX export
│   │   ├── ai.js              # Draft, improve, quality, recommend, appeal, chat, preview export
│   │   ├── departments.js     # Public directory & knowledge base
│   │   ├── replies.js         # Upload & analyze government replies
│   │   └── admin.js           # Admin metrics & department CRUD
│   └── tests/
│       └── api.test.js        # Automated functional test suite (Slide 9)
└── client/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── lib/api.js
        ├── context/AuthContext.jsx
        ├── components/
        │   ├── Layout.jsx
        │   └── AuthModal.jsx
        └── pages/
            ├── HomePage.jsx
            ├── CreateRtiPage.jsx
            ├── ChatbotPage.jsx
            ├── ReplyAnalyzerPage.jsx
            ├── FirstAppealPage.jsx
            ├── DashboardPage.jsx
            ├── DepartmentsPage.jsx
            ├── AdminDashboardPage.jsx
            └── HelpPage.jsx
```
