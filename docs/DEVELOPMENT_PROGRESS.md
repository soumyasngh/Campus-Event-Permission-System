# Development Progress

## Current phase

Backend foundation and user model

## Completed tasks

- Created the initial AI/development instructions in `AGENTS.md`.
- Created the project overview in `README.md`.
- Created this development progress tracker.
- Initialized the backend Node.js project with ES modules, Express, Mongoose, dotenv, CORS, Helmet, and nodemon.
- Added the Express app, server entry point, Mongoose connection helper, and `/api/health` route.
- Added backend environment example and ignore rules.
- Verified the server starts and `GET /api/health` returns the expected JSON response.
- Added a Mongoose User model with role and status validation, normalized unique email, optional student/faculty references, timestamps, and bcrypt password hashing before save.

## Current task

User model (complete). Login and authentication are not implemented.

## Next task

Await the user's next instruction. Login/authentication flows, other application models, approval workflow, and frontend implementation have not started.

## Known issues

- MongoDB connectivity was verified successfully using IPv4 (`family: 4`) in `backend/src/config/database.js`. The default IPv6 route previously failed TLS; this is a network-path limitation, not a model issue.
- `npm install` reported two moderate dependency audit findings. Dependencies were not changed in response to the audit output.

## Last working checkpoint

Backend foundation, IPv4 MongoDB connection, and User model validation complete. Login/authentication not implemented. No Git checkpoint or commit has been created.
