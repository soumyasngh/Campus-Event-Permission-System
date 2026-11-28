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

## Current task

The Department, ClassSection, Subject, and SubjectTeacherAssignment models are implemented and covered by isolated schema tests. Authentication and authorization middleware are also covered by tests. The test-user script for Atlas login verification remains unrun.

## Next task

If database-backed login verification is still needed, run the test-user script with a temporary `TEST_USER_PASSWORD`, verify login against Atlas, then delete the test account and remove the temporary script. Other application models, approval workflow, and frontend implementation have not started.

## Known issues

- MongoDB connectivity was verified successfully using IPv4 (`family: 4`) in `backend/src/config/database.js`. The default IPv6 route previously failed TLS; this is a network-path limitation, not a model issue.
- A populated MongoDB credential was found in the prior `.env.example` and replaced with a placeholder. Treat that credential as exposed and rotate it in Atlas; update the ignored `backend/.env` with the new value.
- Login behavior has not been tested against Atlas data; the route tests used an in-memory User lookup stub. Manual database-backed verification remains.
- The Atlas test-user script has not been executed. After login verification, remove the test account from Atlas and delete `backend/scripts/create-test-user.js`.
- Authentication middleware tests use an injected in-memory User model and do not create or modify MongoDB accounts.
- `npm install` reported two moderate dependency audit findings. Dependencies were not changed in response to the audit output.

## Last working checkpoint

Backend foundation, IPv4 MongoDB connection, User, Department, ClassSection, Subject, and SubjectTeacherAssignment models, authentication utilities, login API, authentication and role authorization middleware, and tests are in place. Database-backed login verification remains pending. No Git checkpoint or commit has been created.
