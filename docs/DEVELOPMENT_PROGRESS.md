# Development Progress

## Current phase

Backend academic structure models

## Completed tasks

- Created the initial AI/development instructions in `AGENTS.md`.
- Created the project overview in `README.md`.
- Created this development progress tracker.
- Initialized the backend Node.js project with ES modules, Express, Mongoose, dotenv, CORS, Helmet, and nodemon.
- Added the Express app, server entry point, Mongoose connection helper, and `/api/health` route.
- Added backend environment example and ignore rules.
- Verified the server starts and `GET /api/health` returns the expected JSON response.
- Added a Mongoose User model with role and status validation, normalized unique email, optional student/faculty references, timestamps, and bcrypt password hashing before save.
- Added a bcrypt password comparison utility and a JWT generation utility with a minimal `sub`/`role` payload and configurable expiration.
- Added JWT environment variable examples and ensured `.env.example` remains trackable while actual environment files stay ignored.
- Added `POST /api/auth/login` with Zod request validation, normalized email lookup, explicit password-hash selection, generic credential failures, inactive-account rejection, JWT response, and safe user fields.
- Verified the login route over HTTP for active login, incorrect password, nonexistent email, inactive user, missing fields, normalized email, and password-hash exclusion using a test-only in-memory User lookup stub.
- Added `backend/scripts/create-test-user.js`, a development-only script for creating one ACTIVE STUDENT test account in MongoDB Atlas using `TEST_USER_PASSWORD` and the existing User model. The script has not been run.
- Added authentication middleware that validates Bearer JWTs with the existing JWT secret, loads the current user by token subject, rejects missing/invalid/expired tokens and missing/inactive accounts, and attaches only safe user fields to `req.user`.
- Added isolated middleware tests for missing and malformed authorization, invalid and expired JWTs, missing and inactive users, and a valid active user. All 7 tests pass when run directly with `node test/authenticate.middleware.test.js`; the Node test runner's `node --test` mode hits a Windows sandbox `spawn EPERM` before executing tests, so the package test script uses direct execution.
- Added reusable role authorization middleware. It accepts one role or a list of roles, returns 401 when `req.user` is missing, returns 403 when the authenticated user's role is not explicitly allowed, and calls `next()` for an allowed role. The middleware uses the User model's existing role list so accepted role names stay consistent.
- Added authorization tests for missing user, allowed and disallowed roles, multiple allowed roles, and all five defined roles. `npm test` passes all 12 authentication and authorization tests; authorization tests use request mocks and do not access MongoDB.
- Added the Department Mongoose model with required trimmed name, required trimmed and uppercased unique code, required User reference for the HOD, `isActive` defaulting to true, and timestamps. HOD role validation remains for the future service layer.
- Added isolated Department model tests for valid and required fields, normalization, unique index configuration, active default, HOD reference, and timestamp configuration. `npm test` passes all 19 authentication, authorization, and Department tests without connecting to MongoDB.
- Added the ClassSection Mongoose model with required Department and User references, academic year restricted to 1–4, trimmed uppercase section, `isActive` defaulting to true, timestamps, and a unique compound index on department, year, and section.
- Added isolated ClassSection model tests for valid and required fields, year validation, section normalization, active default, both references, compound unique index, and timestamps. `npm test` passes all 28 authentication, authorization, Department, and ClassSection tests without connecting to MongoDB.
- Added the Subject Mongoose model with a required Department reference, required trimmed name and uppercase code, `isActive` defaulting to true, timestamps, and a unique compound index on department and code.
- Added isolated Subject model tests for valid and required fields, name/code trimming, uppercase normalization, active default, Department reference, compound unique index, and timestamps. `npm test` passes all 36 authentication, authorization, and academic model tests without connecting to MongoDB.
- Added the SubjectTeacherAssignment Mongoose model with required Subject, ClassSection, and User references, `isActive` defaulting to true, timestamps, and a unique compound index on subject and classSection. Department consistency and teacher-role checks remain for the future service layer.
- Added isolated SubjectTeacherAssignment model tests for valid and required fields, all three references, active default, compound unique index, and timestamps. `npm test` passes all 44 authentication, authorization, and academic model tests without connecting to MongoDB.
- Added the Student Mongoose model with required User and ClassSection references, required trimmed unique enrollment number, unique User reference, `isActive` defaulting to true, and timestamps. Department, student name, email, and role are obtained or validated through references and future service logic rather than duplicated here.
- Added isolated Student model tests for valid and required fields, enrollment number trimming, unique indexes, both references, active default, and timestamps. `npm test` passes all 53 authentication, authorization, and academic model tests without connecting to MongoDB.
- Added the Application Mongoose model for individual and team requests, with Student references for creator and participants, required event details, ordered start/end dates, finalized application type and status enums, `DRAFT` default status, optional rejection reason, and timestamps. `eventType` is a required trimmed string because no event-type taxonomy was established.
- Added isolated Application model tests for individual and team documents, required fields, enum validation, default status, creator and participant references, date ordering, rejection reason, and timestamps. `npm test` passes all 65 authentication, authorization, academic model, and application tests without connecting to MongoDB.
- Added `POST /api/applications`, protected by JWT authentication and `STUDENT` role authorization. Zod validation trims and validates event fields, date range, application type, and participant ObjectIds; strict request validation rejects client-supplied creator/status/decision fields.
- Added application submission service logic that resolves the creator from the authenticated User ID, requires an active Student record, restricts individual applications to the creator, validates active team participants, adds the creator when omitted, and creates one application with status `PENDING_TG`.
- Added isolated validation, service, and HTTP route tests for individual/team submissions, creator inclusion, participant validation and duplicates, event validation, client-controlled fields, authorization, and the response envelope. `npm test` passes all 76 tests without connecting to MongoDB. Controlled database integration testing remains pending.
- Added `GET /api/applications/tg/pending`, protected by the existing authentication middleware and explicit `TEACHER_GUARDIAN` authorization. It finds the TG's active ClassSections, routes applications by each creator's Student ClassSection, filters to `PENDING_TG`, and returns safe application, creator, and participant summaries.
- Added mocked service and HTTP route tests for assigned-section isolation, creator-based team routing, pending-status filtering, empty results, successful TG access, and rejection of unauthenticated, STUDENT, HOD, and ADMIN requests. The full `npm test` suite passes all 83 tests; no database records are created by these tests.
- Updated the TG pending applications response to include each application's `status` field. The service projection includes `status`, and the response mapping test verifies `PENDING_TG`; filtering, routing, and authorization are unchanged.
- Implemented `GET /api/applications/hod/pending`. It requires authentication and the `HOD` role, resolves the caller's active Department through its `hod` reference, and lists only `PENDING_HOD` applications whose creator's active Student/ClassSection belongs to that department. Responses include event details and safe creator/participant summaries; team applications follow the creator's department. Mocked service and HTTP tests cover department isolation, status filtering, team participant details, sensitive-field exclusion, authentication/authorization, and an HOD without an active department. Pending verification: real MongoDB integration and Postman/manual request.
- Implemented `PATCH /api/applications/:applicationId/hod-decision`, protected by authentication and HOD-role authorization. Validation checks the ObjectId and strict APPROVE/REJECT body, requiring and trimming rejection reasons. The service scopes the atomic conditional update to creators in the HOD's active department and `PENDING_HOD`, sets `APPROVED` or `REJECTED`, clears old rejection reasons on approval, and returns 404/409/403 for unavailable, no-longer-pending, or unassigned-department cases. Mocked tests cover transitions, validation, ownership, repeated decisions, atomic predicate, and HTTP authentication/authorization. Live MongoDB integration and Postman/manual verification remain pending; no subject-teacher notifications are implemented.
- Added `PATCH /api/applications/:applicationId/tg-decision`, restricted to authenticated `TEACHER_GUARDIAN` users. The service routes by the creator's active Student record in the TG's active ClassSections and uses a conditional update to transition only `PENDING_TG` applications to `PENDING_HOD` or `REJECTED`. Rejection reasons are validated and stored; previously stored reasons are cleared on approval.
- Added TG decision tests for approval/rejection, atomic repeated-decision handling, ownership and team creator routing, request validation, malformed JSON, and authentication/role restrictions. The complete `npm test` suite passes all 94 tests; `git diff --check` passes. Tests use mocks and do not create MongoDB records.
- Updated direct authentication and authorization rejection responses to include the standardized `errors: []` envelope required by the API response format.
- Added `backend/scripts/seed-application-test-data.js`, a development-only idempotent seed script for the existing Test Student account and the minimum HOD, TG, Department, ClassSection, and Student data required by application submission. It refuses production mode, refuses databases other than `present-pass-new`, creates records through existing Mongoose models, and fails on conflicting existing data rather than overwriting it.
- Ran the seed script twice against the configured `present-pass-new` database. The first run created both test Users, Department, ClassSection, and Student, and linked the existing Test Student User; the second run verified the same records already existed. The script verifies all relationships before reporting success.
- Added `npm run seed:application-test-data` for running the development seed. The complete `npm test` suite passes all 76 tests after seeding.

## Current task

The academic models, `POST /api/applications`, TG and HOD pending lists, TG decisions, and HOD decisions are implemented and covered by mocked tests. The complete backend test suite passes 109 tests; syntax checks plus `git diff --check` pass. Required development records are seeded and their links verified in `present-pass-new`. Decision and pending-list behavior have not been tested against a live database; database-backed login verification also remains pending.

## Next task

Perform controlled database integration tests of the TG and HOD pending lists and decisions using seeded accounts/data. If database-backed login verification is still needed, run the test-user script with a temporary `TEST_USER_PASSWORD`, verify login against Atlas, then delete the test account and remove the temporary script. Subject-teacher notifications and frontend implementation have not started.

## Known issues

- MongoDB connectivity was verified successfully using IPv4 (`family: 4`) in `backend/src/config/database.js`. The default IPv6 route previously failed TLS; this is a network-path limitation, not a model issue.
- A populated MongoDB credential was found in the prior `.env.example` and replaced with a placeholder. Treat that credential as exposed and rotate it in Atlas; update the ignored `backend/.env` with the new value.
- Login behavior has not been tested against Atlas data; the route tests used an in-memory User lookup stub. Manual database-backed verification remains.
- The Atlas test-user script has not been executed. After login verification, remove the test account from Atlas and delete `backend/scripts/create-test-user.js`.
- Development seed data currently exists in the `present-pass-new` database: HOD and TG test Users, one APPTEST Department, one APPTEST Year 3 Section Z ClassSection, and one Student linked to the existing Test Student User. The seed script verifies references and refuses conflicting existing records.
- Authentication middleware tests use an injected in-memory User model and do not create or modify MongoDB accounts.
- `npm install` reported two moderate dependency audit findings. Dependencies were not changed in response to the audit output.

## Last working checkpoint

Backend foundation, IPv4 MongoDB connection, academic models, authentication utilities, login API, authentication and role authorization middleware, application submission and TG pending-list endpoints, and development seed script are in place and covered by tests. Seeded academic links were verified against `present-pass-new`; database-backed login verification and TG pending-list integration testing remain pending. No Git checkpoint or commit has been created.
