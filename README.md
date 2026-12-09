# Exam Management System — Frontend

Teacher workspace for the exam platform: dashboard, question bank and profile. React 19 SPA
built with Vite, talking to the backend in [`../backend`](../backend).

## Getting started

```powershell
cd frontend
npm install
Copy-Item .env.example .env   # set VITE_API_BASE_URL to your backend's PORT
npm run dev                   # http://localhost:5173
```

Open `/platform` to sign in with the seeded super-admin and provision an organisation. Organisation accounts use `/<slug>/login`. Student registration, password recovery and all workspace routes share that organisation prefix.

| Script                      | Purpose                                                |
| --------------------------- | ------------------------------------------------------ |
| `npm run dev`               | Dev server on port 5173                                |
| `npm run build` / `preview` | Production bundle in `dist/` and a local preview of it |
| `npm test`                  | Unit tests (Node test runner, no browser needed)       |
| `npm run lint` / `format`   | ESLint and Prettier, same style as the backend         |

## How it talks to the API

The browser calls the backend directly at `VITE_API_BASE_URL` (full URL including
`/api/v1`). There is no dev proxy. Two settings have to agree:

- The backend's `CORS_ORIGINS` must contain this app's origin (`http://localhost:5173` for
  `npm run dev`, `http://localhost:4173` for `npm run preview`). The backend already allows
  credentials.
- Every request uses `credentials: 'include'`, so the httpOnly refresh cookie (scoped to
  `/api/v1/auth`, `SameSite=Strict`) travels cross-origin. This works because
  `localhost:5173` and `localhost:4100` are the same _site_; ports do not count. In
  production the SPA and API must likewise share a registrable domain (e.g.
  `app.example.com` and `api.example.com`), and the cookie is `Secure`, so HTTPS is required.

If the configured URL answers with something other than this backend's response envelope,
the UI says so ("Is VITE_API_BASE_URL pointing at the exam backend?") rather than showing a
bare status code.

Session handling (`src/api/client-core.js`):

- The access token lives in memory only. A reload restores the session by calling
  `POST /auth/refresh`, which the browser authenticates with the cookie.
- A request rejected with `TOKEN_EXPIRED` triggers one refresh and one retry.
- The backend rotates the refresh session on every use and treats a replayed token as a
  leak, revoking every session. So refreshes are **single-flight** within a tab and
  serialized **across tabs** with the Web Locks API. Without this, React StrictMode's double
  effects or two tabs opening together would sign the user out everywhere.

## Screens

Navigation is built from the caller's permissions, so each role sees its own workspace and
lands on its own home page: admins on `/admin`, teachers on `/dashboard`, moderators on
`/exams`. Routes are also guarded with `RequirePermission`; the server enforces the same
rules.

### Admin and moderator

| Route                   | Screen                                                                                                                                                                        | Backend calls                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `/admin`                | Overview: KPIs, "needs attention" gaps, 8-week authoring trend, bank composition, most active teachers, upcoming exams                                                        | `GET /admin/overview`                                                                           |
| `/admin/teachers`       | Teacher metrics table (search, subject, status, sort) and **Add teacher** dialog with a generated temporary password                                                          | `GET /admin/teachers`, `POST /users`                                                            |
| `/admin/teachers/:id`   | Edit name and subjects, reset password, disable or enable, view and end sessions                                                                                              | `/users/{id}`, `/users/{id}/sessions`, `/users/{id}/revoke-sessions`                            |
| `/admin/subjects`       | Subject cards with teacher and question counts; **Add subject**                                                                                                               | `GET /admin/subjects`, `POST /subjects`                                                         |
| `/admin/subjects/:id`   | Edit, archive or restore, and **assign teachers**                                                                                                                             | `/subjects/{id}`, `PUT /subjects/{id}/teachers`                                                 |
| `/admin/question-types` | Turn question types on or off for new questions                                                                                                                               | `/settings/question-types`                                                                      |
| `/exams`                | Exams by status, search and subject                                                                                                                                           | `GET /exams`                                                                                    |
| `/exams/new`            | Step 1: details, window, duration and rules                                                                                                                                   | `POST /exams`                                                                                   |
| `/exams/:id`            | Tabs: **Details**, **Paper** (pick questions, order, per-exam marks), **Students** (batches and individual students), **Publish** (readiness checklist, publish or unpublish) | `/exams/{id}`, `/questions`, `/exams/{id}/assignments`, `/exams/batches`, `/exams/{id}/publish` |

Moderators get the exam screens and a read-only question bank. Individual student
assignment needs `user:manage`, so moderators assign by batch.

### Teacher

| Route                | Screen                                                                                 | Backend calls                                                             |
| -------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `/login`             | Email and password login                                                               | `POST /auth/login`                                                        |
| `/dashboard`         | Greeting, last-edited question, teaching scope, counts by type, subject and difficulty | `/questions/stats`, `/questions`, `/profile/subjects`                     |
| `/question-bank`     | Search and filter by subject, type, difficulty, author, status; paginated              | `GET /questions`                                                          |
| `/question-bank/new` | Create any of the four question types                                                  | `POST /questions`                                                         |
| `/question-bank/:id` | Edit, deactivate or reactivate; read-only for moderators                               | `GET`, `PATCH`, `DELETE /questions/{id}`                                  |
| `/profile`           | Name, teaching scope, permissions, password change, active sessions                    | `/profile`, `/auth/change-password`, `/auth/sessions`, `/auth/logout-all` |

Behaviour worth knowing:

- **Permissions drive the UI.** Create buttons and editing appear only with `question:write`.
  Moderators can browse everything but get a read-only editor, and the server withholds
  answer keys from them.
- **Type and subject lock after creation**, matching the backend; the editor says so instead
  of offering controls that would be rejected.
- **Filters live in the URL**, so reloads, back/forward and shared links keep them.
- **Unsaved edits are guarded** on in-app navigation and tab close.
- **Client validation mirrors the backend rules** (`question-model.js` vs
  `question.rules.js`) for instant feedback; server errors map onto the same fields.
- Students who log in are signed out with a message, since they use a separate exam app.

## Structure

```
src/
├─ api/            client-core.js (framework-free, unit-tested), client.js, endpoints.js
├─ auth/           AuthContext (session restore, login/logout, permissions), RequireAuth
├─ components/     Field, ConfirmDialog, Toast, EmptyState, ErrorNotice, Spinner, ...
├─ config/brand.js product name and role labels in one place
├─ features/admin/ queries, TeacherMetricsTable, CreateTeacherDialog
├─ features/exams/ queries, exam-form.js (form <-> API), ExamDetailsForm, PaperBuilder, AssignmentsPanel
├─ features/questions/
│  ├─ question-model.js   form <-> API mapping and validation (unit-tested)
│  ├─ queries.js          TanStack Query hooks and cache invalidation
│  ├─ AnswerEditor.jsx    per-type answer controls
│  └─ QuestionRow.jsx, TypeIcon.jsx, server-errors.js, useUnsavedChangesGuard.js
├─ layout/         AppShell, Sidebar (collapsible, mobile drawer), BrandMark
├─ pages/          Login, Dashboard, QuestionBank, QuestionEditor, Profile, NotFound
│  ├─ admin/       Overview, Teachers, TeacherDetail, Subjects, SubjectDetail, QuestionTypes
│  └─ exams/       Exams, ExamCreate, ExamDetail
└─ styles/         tokens.css (palette), base, layout, components, pages
```

The product name is a placeholder in `src/config/brand.js`.
