# Development Progress

## Current phase

Backend foundation and authentication utilities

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

## Current task

Authentication utilities (complete). Login API and authentication middleware are not implemented.

## Next task

Await the user's next instruction. Login API, authentication middleware, other application models, approval workflow, and frontend implementation have not started.

## Known issues

- MongoDB connectivity was verified successfully using IPv4 (`family: 4`) in `backend/src/config/database.js`. The default IPv6 route previously failed TLS; this is a network-path limitation, not a model issue.
- A populated MongoDB credential was found in the prior `.env.example` and replaced with a placeholder. Treat that credential as exposed and rotate it in Atlas; update the ignored `backend/.env` with the new value.
- `npm install` reported two moderate dependency audit findings. Dependencies were not changed in response to the audit output.

## Last working checkpoint

Backend foundation, IPv4 MongoDB connection, User model validation, password comparison, and JWT generation are implemented and checked. Login API and middleware remain unimplemented. No Git checkpoint or commit has been created.
