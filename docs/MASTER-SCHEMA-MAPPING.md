# Science On Wheels - Master (`kctmcpcjsdsnvkzwowlq`) — Schema & Route Guide

This project (`science-on-wheel-optimized`) currently runs **Prisma** against a **31-table schema** (`DATABASE_URL` / `DIRECT_URL`), while your new Supabase project **`Science On Wheels - Master`** (`https://kctmcpcjsdsnvkzwowlq.supabase.co`) already has a **66-table master schema**.

> [!CAUTION]
> **Do NOT run `npm run db:migrate -- --apply-reviewed` against `Science On Wheels - Master`.**
> Its schema is already deployed and pre-seeded with RBAC and Maharashtra location data. Running the legacy 31-table migration against it would conflict with its existing tables.

## 1. Pre-seeded data already inside Master DB

| Table | Rows | Contents |
|---|---:|---|
| `State` | 1 | `Maharashtra` (`MH`) |
| `Region` | 6 | `Konkan`, `Pune`, `Nashik`, `Chhatrapati Sambhajinagar`, `Amravati`, `Nagpur` Divisions |
| `District` | 36 | All 36 Maharashtra districts linked to their division |
| `Role` | 5 | `SUPER_ADMIN`, `REGIONAL_ADMIN`, `SCIENCE_COMMUNICATOR`, `TEACHER`, `STUDENT` |
| `Permission` | 36 | Fine-grained RBAC keys (`dashboard.view`, `schools.manage`, `field.trip.execute`, etc.) |
| `RolePermission` | 94 | `SUPER_ADMIN` (36), `REGIONAL_ADMIN` (36), `SCIENCE_COMMUNICATOR` (13), `TEACHER` (6), `STUDENT` (3) |

All other 60 tables currently have `0` rows.

## 2. Key schema differences vs current app (31 tables → 66 tables)

| Legacy Prisma model | Master DB table(s) | Main differences |
|---|---|---|
| `User` | `User` + `Role` + `Session` | Uses `roleId` FK → `Role` (no `role` enum), `status` (`UserStatus`) instead of `isActive`, and no inline school/address fields (moved to `School`). |
| `School` (8 cols) | `School` (29 cols) | Stores all school metadata, address, `regionId`/`districtId`/`blockId`, lat/lng, principal contact, infrastructure flags (`hasScienceLab`, `hasElectricity`, `hasInternet`), and `priorityScore`. |
| `Participant` | `Student` + `Teacher` | Split into two separate tables (`Student` holds `totalXp`/`level`; `Teacher` holds `subjectTaught`). |
| `Event` | `Event` + `SchoolRegistration` | `schoolId` required FK, `busId`, `eventCode`, `eventDate`, `startTime`, `endTime`, `expectedStudentCount`, `readinessPercentage`. |
| `Experiment` | `Experiment` + `ExperimentRequirement` | Uses `title`, `targetGradeRange`, `difficultyLevel`, `riskLevel`, `safetyInstructions`, `durationMinutes`. |
| `Attendance` | `Attendance` | Uses `studentId`/`teacherId` + `isPresent` (boolean) + `recordedById`. |
| `SessionParticipant` | `SessionParticipant` | Uses `id` + `studentId`/`teacherId` (no `participantId`). |
| `AssignmentSubmission` | `AssignmentSubmission` | Uses `studentId`/`teacherId` + `reviewedById`. |
| `Certificate` | `Certificate` | Uses `studentId` (required) + `qrCodeUrl` + `issuedById`. |
| `Feedback` (~38 flat cols) | `Feedback` | Normalized: `userRole`, `rating`, `comments`, `responses` (`jsonb`). |
| `QuizQuestion` | `Quiz` + `QuizQuestion` | Uses `quizId`, `questionText`, `options` (`text[]`). |
| `QuizAttempt` | `QuizAttempt` | Uses `quizId`, `studentId`, `maxScore`, `accuracy`. |
| `UserGamification` | `Student` + `StudentBadge` | XP & level live on `Student`; badges live in `StudentBadge`. |
| `Announcement` | `Announcement` | Uses `content`, `targetRoles` (`RoleName[]`), `createdById`. |
| `ClassroomLog` | `ClassroomLog` | Uses `notes` instead of `note`. |
| `ProgramExperiment` | `ProgramExperiment` | Uses `durationMinutes`, `facilitatorId` FK → `User`. |
| `ReadinessCheck` | `ReadinessCheck` | Uses `reviewedById`. |
| `LearningResource` | `LearningResource` | Uses `resourceType`, `targetGrade`, `fileUrl`. |
| `LearningAssignment` | `LearningAssignment` | Uses `createdById`, `schoolId`. |
| `ReportSnapshot` | `ReportSnapshot` | Uses `generatedById`, `createdAt`. |
| `AnalyticsConfig` | `SystemConfig` | Key/value configuration table. |

New Master modules not in the legacy schema: `Bus`, `BusMaintenanceRecord`, `GpsDevice`, `GPSPosition`, `Route`, `RouteStop`, `RouteAssignment`, `Trip`, `EventsOnCommunicator`, `StaffTravelAssignment`, `EquipmentMaster`, `Equipment`, `EquipmentMovement`, `Consumable`, `InventoryTransaction`, `ProcurementRequest`, `OperationalExpense`, `OperationalIssue`, `DocumentVault`, `CurriculumNode`, `GeographicCoverageRecord`, `AIPrioritizationModel`, `AuditLog`, `Block`, `State`, `Region`, `District`.

## 3. New Master API routes (`/api/master`)

Mounted in `apps/api/src/app.ts` via `apps/api/src/routes/master.ts` using server-only `SUPABASE_URL` + `SUPABASE_SECRET_KEY`:

- **Public:**
  - `GET /api/master/health` — live connection check and table counts
  - `GET /api/master/reference/locations[?districtId=...]` — `State`, `Region`, `District`, and optional `Block`
- **Authenticated (`requireAuth`):**
  - `GET /api/master/schools[?districtId=&regionId=&q=&limit=]`
  - `GET /api/master/students[?schoolId=&limit=]`, `POST /api/master/students`
  - `GET /api/master/teachers[?schoolId=&limit=]`, `POST /api/master/teachers`
  - `GET /api/master/events[?status=&schoolId=&limit=]`
  - `GET /api/master/experiments[?subject=&limit=]`
  - `GET /api/master/quizzes[?limit=]`
  - `POST /api/master/school-registrations`
- **Admin (`requireRole(Role.ADMIN)`):**
  - `POST /api/master/schools`, `PATCH /api/master/schools/:id`, `DELETE /api/master/schools/:id`
  - `GET /api/master/school-registrations[?status=&limit=]`
  - `GET /api/master/rbac` — full `Role` + `Permission` matrix
  - `GET /api/master/certificates`
  - `GET /api/master/buses`, `GET /api/master/routes`, `GET /api/master/trips`
  - `GET /api/master/inventory`, `GET /api/master/procurement`, `GET /api/master/issues`, `GET /api/master/expenses`, `GET /api/master/documents`
  - `GET /api/master/coverage`, `GET /api/master/prioritization`, `GET /api/master/audit-logs`, `GET /api/master/system-config`

## 4. Step-by-step: what you need to do next

1. **Rotate the exposed secret key** (recommended): In Supabase Dashboard (`Science On Wheels - Master`) → **Project Settings → API Keys**, regenerate `sb_secret_...` and update `SUPABASE_SECRET_KEY` in `.env` and `apps/api/.env`.
2. **Provide the PostgreSQL connection strings** if you want **Prisma** (login, existing UI pages) to move completely to `Science On Wheels - Master`:
   - In Supabase Dashboard → **Connect**, copy both:
     - `DATABASE_URL` (transaction pooler, port `6543`, `?pgbouncer=true&sslmode=require`)
     - `DIRECT_URL` (session pooler, port `5432`, `?sslmode=require`)
3. **Pull the Master schema into Prisma** (only after step 2, and keep a backup of the current `prisma/schema.prisma`):
   - `npx prisma db pull --schema prisma/schema.prisma`
   - Do **not** run `prisma migrate deploy` or `prisma db push` on Master until reviewed.
4. **Update authentication & existing routes** to match the Master `User` (`roleId` + `Role`), `Student`/`Teacher`, `School` (29 cols), `Event`, `Experiment`, `Feedback.responses`, and `Quiz`/`QuizQuestion` tables.
5. **Seed initial accounts in Master DB** (currently `User`, `School`, `Event`, `Experiment`, `Student`, `Teacher` all have `0` rows): create at least one `SUPER_ADMIN` user (linked to `roleId = 'cmvl7z9me0010bbsskcumyb0n'`) and initial experiments/schools/games.
6. **Confirm RLS & grants** on `Science On Wheels - Master`: verify `anon`/`authenticated` cannot directly read/write private tables from the browser. Keep `SUPABASE_SECRET_KEY` server-only (never in `VITE_*`).

