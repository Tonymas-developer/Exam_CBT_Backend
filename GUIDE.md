# GFA SchoolCBT — Backend Guide
### MVC Architecture · REST API · Node.js + Express + MongoDB

---

## Table of Contents
1. [Folder Structure](#1-folder-structure)
2. [Setup & Installation](#2-setup--installation)
3. [Architecture Overview (MVC)](#3-architecture-overview-mvc)
4. [Security Layers Explained](#4-security-layers-explained)
5. [Authentication System](#5-authentication-system)
6. [Data Models](#6-data-models)
7. [API Reference (All Endpoints)](#7-api-reference-all-endpoints)
8. [Role & Permission System](#8-role--permission-system)
9. [Connecting the Frontend](#9-connecting-the-frontend)
10. [What to Build Next](#10-what-to-build-next)

---

## 1. Folder Structure

```
backend/
├── server.js                  ← Entry point: middleware stack + route mounts
├── .env                       ← Secret config (NEVER commit this)
├── .env.example               ← Template for teammates
├── package.json
│
├── config/
│   └── db.js                  ← MongoDB connection
│
├── models/                    ← M in MVC — Mongoose schemas
│   ├── Admin.model.js
│   ├── Student.model.js
│   ├── Exam.model.js
│   ├── Question.model.js
│   └── Result.model.js
│
├── controllers/               ← C in MVC — business logic
│   ├── adminAuth.controller.js
│   ├── studentAuth.controller.js
│   ├── admin.controller.js
│   ├── student.controller.js
│   ├── exam.controller.js
│   ├── question.controller.js
│   └── result.controller.js
│
├── routes/                    ← V in MVC (the routing layer) — maps URLs to controllers
│   ├── adminAuth.routes.js
│   ├── studentAuth.routes.js
│   ├── admin.routes.js
│   ├── student.routes.js
│   ├── exam.routes.js
│   ├── question.routes.js
│   └── result.routes.js
│
├── middleware/
│   ├── auth.middleware.js     ← JWT verification + role guards
│   └── errorHandler.js        ← Global error catcher
│
└── utils/
    ├── jwt.util.js            ← Token generation + cookie sending
    └── codeGenerator.util.js  ← Unique CBT code generator
```

**MVC Separation Rule:**
- **Model** — knows nothing about HTTP, only the database shape
- **Controller** — reads from `req`, calls the model, writes to `res`
- **Route** — just maps `METHOD /path` → `controller function`
- **Middleware** — sits between route and controller for cross-cutting concerns (auth, errors)

---

## 2. Setup & Installation

### Step 1 — Install dependencies
```bash
cd backend
npm install
```

This installs all packages in `package.json`:
| Package | Purpose |
|---|---|
| `express` | HTTP framework |
| `mongoose` | MongoDB ODM |
| `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT creation & verification |
| `dotenv` | Load `.env` variables |
| `cors` | Cross-origin resource sharing |
| `helmet` | Security HTTP headers |
| `express-rate-limit` | Brute-force protection |
| `express-mongo-sanitize` | NoSQL injection protection |
| `morgan` | HTTP request logger |
| `cookie-parser` | Parse httpOnly cookies |
| `nodemon` | Auto-restart in development |

### Step 2 — Create your `.env` file
```bash
cp .env.example .env
```
Then fill in:
```
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://youruser:yourpassword@cluster0.xxxx.mongodb.net/schoolcbt
JWT_SECRET=<generate below>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

**Generate a strong JWT secret:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Paste the output as your `JWT_SECRET`. It must be at least 64 characters.

### Step 3 — Add cookie-parser to server.js
In `server.js`, add this line after `express()`:
```js
const cookieParser = require("cookie-parser");
app.use(cookieParser());
```

### Step 4 — Run the server
```bash
npm run dev
```
You should see:
```
✅ MongoDB connected: cluster0.xxxx.mongodb.net
🚀 GFA CBT server running on port 5000 [development]
```

Test the health check:
```
GET http://localhost:5000/api/health
```

---

## 3. Architecture Overview (MVC)

Every request flows in one direction:

```
Browser/Frontend
      │
      ▼
  server.js  ──► Security Middleware (helmet, cors, rate-limit, sanitize)
      │
      ▼
  routes/*.routes.js  ──► Auth Middleware (protect, authorize)
      │
      ▼
  controllers/*.controller.js  ──► Models (mongoose queries)
      │
      ▼
  Response (JSON)  ──► Browser/Frontend
```

**If an error occurs at any point**, it's passed to `next(error)` and caught
by the global `errorHandler` middleware in `middleware/errorHandler.js`.

---

## 4. Security Layers Explained

The backend has **7 layers of security**, stacked in order:

### Layer 1 — `helmet()`
Sets 11 HTTP headers automatically:
- `X-Content-Type-Options: nosniff` — prevents MIME sniffing
- `X-Frame-Options: DENY` — prevents clickjacking
- `Content-Security-Policy` — restricts resource loading
- And more. Zero config required from you.

### Layer 2 — CORS (Cross-Origin Resource Sharing)
```js
cors({ origin: process.env.CLIENT_URL, credentials: true })
```
Only your React app at `http://localhost:5173` can call the API.
Any other origin (a hacker's site) gets blocked by the browser.

### Layer 3 — Rate Limiting
Two separate limits:
- **General API**: 100 requests per 15 minutes per IP
- **Auth routes**: 10 requests per 15 minutes per IP

This prevents brute-forcing passwords and API abuse.

### Layer 4 — Payload Size Cap
```js
express.json({ limit: "10kb" })
```
Rejects any request body over 10kb, protecting against large payload attacks.

### Layer 5 — `express-mongo-sanitize`
Strips keys containing `$` or `.` from `req.body` and `req.query`.
This prevents MongoDB operator injection like:
```json
{ "email": { "$gt": "" } }   ← Would bypass password check without sanitization
```

### Layer 6 — JWT Authentication (`middleware/auth.middleware.js`)
- Reads token from `Authorization: Bearer <token>` header OR `httpOnly` cookie
- Verifies the signature with `JWT_SECRET`
- Checks if token is expired
- Confirms the user still exists in the DB
- Confirms the user hasn't changed their password since token was issued

### Layer 7 — Role Authorization
```js
authorize("superadmin")           // only superadmin
authorize("superadmin", "teacher") // either role
authorize("student")              // only students
```
Applied per-route so each endpoint only accepts the right user type.

### Password Security
- Passwords are hashed with **bcrypt at cost factor 12** (very strong)
- Raw passwords are NEVER stored or logged
- The `password` field has `select: false` — it's excluded from ALL queries unless you explicitly add `.select("+password")`
- `tempPassword` (for first-login) is also hashed and excluded

---

## 5. Authentication System

### How Admin Login Works

```
Admin enters email + password
        │
        ▼
POST /api/auth/admin/login
        │
        ├── First login (hasSetPassword = false)?
        │       └── Compare with tempPassword
        │               ├── Wrong → 401
        │               └── Correct → return { requiresPasswordSetup: true, adminId }
        │                          → Frontend shows "Set Your Password" screen
        │
        └── Normal login
                └── Compare with hashed password
                        ├── Wrong → 401
                        └── Correct → JWT in cookie + response body
```

### How Student Login Works

Students use their **unique CBT code** (e.g. `CBT-8X4K2`) + password.
On first login, they have no password yet — the system prompts them to create one.

```
Student enters uniqueCode + password
        │
        ▼
POST /api/auth/student/login
        │
        ├── No password set yet (hasSetPassword = false)?
        │       └── return { requiresPasswordSetup: true, studentId }
        │
        └── Compare password
                └── Correct → JWT issued for "student" role
```

### JWT Token Payload
```json
{
  "id": "64ab1234...",
  "role": "superadmin",
  "iat": 1719000000,
  "exp": 1719604800
}
```

The `role` is embedded in the token so the `protect` middleware knows which
collection to look up (`Admin` vs `Student`) without an extra DB round-trip.

---

## 6. Data Models

### Admin
| Field | Type | Notes |
|---|---|---|
| `name` | String | Required |
| `email` | String | Unique, lowercase |
| `password` | String | Hashed, `select: false` |
| `role` | Enum | `superadmin` or `teacher` |
| `subjects` | [String] | Teacher scope |
| `classes` | [String] | Teacher scope |
| `status` | Enum | `active` or `inactive` |
| `hasSetPassword` | Boolean | First-login guard |
| `tempPassword` | String | Hashed, `select: false` |

### Student
| Field | Type | Notes |
|---|---|---|
| `fullName` | String | Required |
| `email` | String | Unique |
| `uniqueCode` | String | Auto-generated `CBT-XXXXX` |
| `class` | String | e.g. `Primary 4` |
| `term` | Enum | `1st Term`, `2nd Term`, `3rd Term` |
| `password` | String | Hashed, `select: false` |
| `hasSetPassword` | Boolean | First-login guard |
| `verified` | Boolean | Admin can verify student identity |

### Exam
| Field | Type | Notes |
|---|---|---|
| `title` | String | Required |
| `subject` | String | e.g. `Mathematics` |
| `class` | String | e.g. `JSS2` |
| `term` | Enum | 1st/2nd/3rd |
| `duration` | Number | Minutes |
| `type` | Enum | `objectives`, `theory`, `objectives+theory` |
| `status` | Enum | `draft` → `published` → `closed` |
| `createdBy` | ObjectId | Ref to Admin |
| `totalMarks` | Number | Auto-updated when questions are added |

### Question
| Field | Type | Notes |
|---|---|---|
| `exam` | ObjectId | Ref to Exam |
| `type` | Enum | `objective` or `theory` |
| `text` | String | The question body |
| `options` | [String] | For objective only |
| `correctOption` | Number | Index (0-based), `select: false` |
| `theoryAnswer` | String | Model answer, `select: false` |
| `marks` | Number | Default 2 |

### Result
| Field | Type | Notes |
|---|---|---|
| `student` | ObjectId | Ref to Student |
| `exam` | ObjectId | Ref to Exam |
| `answers` | [AnswerSchema] | Array of student's answers |
| `totalScore` | Number | Auto-calculated |
| `percentage` | Number | Auto-calculated |
| `status` | Enum | `pending` (theory) or `graded` |
| `submittedAt` | Date | When exam was submitted |
| `autoSubmitted` | Boolean | Was it a timer auto-submit? |

---

## 7. API Reference (All Endpoints)

### Auth — Admin
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/admin/login` | Public | Login with email + password |
| POST | `/api/auth/admin/setup-password` | Public | Set first permanent password |
| POST | `/api/auth/admin/logout` | Admin | Clear auth cookie |
| GET | `/api/auth/admin/me` | Admin | Get own profile |

### Auth — Student
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/student/login` | Public | Login with CBT code + password |
| POST | `/api/auth/student/setup-password` | Public | Set first password |
| POST | `/api/auth/student/logout` | Student | Clear auth cookie |
| GET | `/api/auth/student/me` | Student | Get own profile |

### Admin Management
| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/admins` | Superadmin | List all admins |
| POST | `/api/admins` | Superadmin | Create new admin/teacher |
| GET | `/api/admins/:id` | Superadmin | Get single admin |
| PUT | `/api/admins/:id` | Superadmin | Update admin |
| DELETE | `/api/admins/:id` | Superadmin | Delete admin |
| POST | `/api/admins/:id/reset-password` | Superadmin | Reset to new temp password |

### Student Management
| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/students` | Admin | List students (filterable by class/term) |
| POST | `/api/students` | Admin | Register new student |
| GET | `/api/students/:id` | Admin | Get student details |
| PUT | `/api/students/:id` | Admin | Update student info |
| DELETE | `/api/students/:id` | Superadmin | Delete student |
| POST | `/api/students/:id/reset-password` | Admin | Reset student password |

### Exams
| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/exams` | All | List exams (filtered by role automatically) |
| POST | `/api/exams` | Admin/Teacher | Create exam |
| GET | `/api/exams/:id` | All | Get single exam |
| PUT | `/api/exams/:id` | Admin/Teacher | Update exam |
| DELETE | `/api/exams/:id` | Admin/Teacher | Delete exam + its questions |

### Questions
| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/questions?examId=xxx` | All | Get questions for an exam |
| POST | `/api/questions` | Admin/Teacher | Add question to exam |
| PUT | `/api/questions/:id` | Admin/Teacher | Update question |
| DELETE | `/api/questions/:id` | Admin/Teacher | Delete question |

### Results
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/results/submit` | Student | Submit exam answers |
| GET | `/api/results` | All | Get results (own for student, all for admin) |
| GET | `/api/results/:id` | All | Get detailed result with answers |
| PUT | `/api/results/:id/grade` | Admin/Teacher | Manually grade theory answers |

---

## 8. Role & Permission System

```
superadmin
   ├── Full access to everything
   ├── Can create/edit/delete other admins
   ├── Can delete students and exams
   └── Can see all results

teacher
   ├── Can create/edit/delete ONLY their own exams
   ├── Can only create exams for their assigned subjects & classes
   ├── Can manage students in their assigned classes
   └── CANNOT manage other admin accounts

student
   ├── Can only see PUBLISHED exams for their class/term
   ├── Can only submit exams ONCE
   ├── Can only see their OWN results
   └── CANNOT see correct answers during exam (select: false on Question model)
```

---

## 9. Connecting the Frontend

### Setting up Axios in your React app
Install axios:
```bash
cd frontend
npm install axios
```

Create `src/api/axios.js`:
```js
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true, // send httpOnly cookies automatically
});

// Attach token from localStorage as fallback
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally — redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
```

### Example: Admin Login call
```js
import api from "../api/axios";

const handleLogin = async (email, password) => {
  try {
    const { data } = await api.post("/auth/admin/login", { email, password });

    if (data.requiresPasswordSetup) {
      // Redirect to setup-password screen, passing adminId
      navigate("/setup-password", { state: { adminId: data.adminId } });
      return;
    }

    localStorage.setItem("token", data.token);
    // Navigate to dashboard
  } catch (error) {
    const message = error.response?.data?.message || "Login failed";
    setError(message);
  }
};
```

### Example: Fetch exams for student dashboard
```js
const { data } = await api.get("/exams");
// Returns only published exams matching student's class & term
// The backend filters automatically based on the JWT
setExams(data.data);
```

### Example: Submit exam
```js
const { data } = await api.post("/results/submit", {
  examId: "64abc...",
  answers: [
    { questionId: "64def...", selectedOption: 2 },
    { questionId: "64ghi...", theoryResponse: "The answer is..." },
  ],
  autoSubmitted: false,
});
// Returns: { totalScore, totalMarks, percentage, status }
```

### Add to your frontend `.env`
```
VITE_API_URL=http://localhost:5000/api
```

---

## 10. What to Build Next

Roughly in order of priority:

1. **Email notifications** — Use `nodemailer` + a free SMTP service (Gmail, Resend, Brevo) to:
   - Send new teacher their temp password by email (not manually)
   - Send student their CBT code when registered
   - Notify students when results are published

2. **Exam timer enforcement** — Currently the timer is only client-side. To enforce it server-side:
   - Store `startedAt` in Result when student first opens an exam
   - On submission, compare `now - startedAt` with `exam.duration`
   - Reject submissions that arrive too late (with a small buffer)

3. **Input validation middleware** — Use `express-validator` or `joi` to validate all incoming request bodies before they reach controllers. This gives much cleaner error messages and keeps validation out of controllers.

4. **Bulk student import** — Let admins upload a CSV to register many students at once using `multer` (file upload) + `csv-parser`.

5. **Dashboard statistics endpoint**
   ```
   GET /api/stats/admin  → total students, exams, results, pass rate
   GET /api/stats/student/:id → exams taken, average score, best subject
   ```

6. **Pagination** — Add `?page=1&limit=20` support to list endpoints using mongoose's `.skip()` and `.limit()`.

7. **Refresh tokens** — The current JWT lasts 7 days. For tighter security, issue short-lived access tokens (15 min) + long-lived refresh tokens (30 days) stored in httpOnly cookies only.
