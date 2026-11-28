# Project Instructions

## Project

Build a one-day prototype of the Campus Event Permission & Attendance Coordination System. The system digitizes student permission applications for academic events and lets subject teachers record that attendance has been considered. It does not replace the college ERP, update ERP attendance, or integrate with an ERP.

## Roles

- Student
- Teacher Guardian (TG)
- HOD
- Subject Teacher
- Admin

Do not add a CR role or a separate Team Leader role.

## Core workflow

1. A student submits an application.
2. The assigned TG approves or rejects it.
3. If approved, the HOD approves or rejects it.
4. If the HOD approves, relevant Subject Teachers are notified.
5. Subject Teachers can mark attendance as considered.

Application statuses are `DRAFT`, `PENDING_TG`, `PENDING_HOD`, `APPROVED`, and `REJECTED`. There is no withdrawal flow. Enforce approval and rejection decisions in the backend. Rejection reasons are mandatory. Submitted applications cannot be edited.

## Applications and academic structure

- Applications may be individual or team applications. Any participating student may create a team application; there is one application document per team, and its creator tracks it.
- Select other team members only from existing student records. Never accept arbitrary student identities.
- Route mixed-department teams using the creator's department.
- A department has an HOD. A class/section belongs to a department and has one TG. Students belong to a department and class/section. Subjects are associated with classes/sections. A Subject Teacher Assignment connects a subject, class/section, and teacher.
- Keep this academic model simple for the prototype.

## Technology and architecture

- Backend: Node.js, Express, MongoDB, Mongoose
- Frontend: React
- Authentication: JWT, bcrypt password hashing, role-based authorization, and admin-created/prelinked accounts. Use test accounts and fake email addresses in the prototype.
- Validation: Zod and centralized error handling
- Architecture: modular monolith, feature-based organization, REST API
- Notifications: persistent in-app notifications stored in MongoDB. Do not add email, SMS, WhatsApp, or Socket.IO notifications to the initial prototype.
- Evidence uploads: PDF, JPG, JPEG, or PNG; maximum 5 MB per file and 3 files per application. Keep files private and store metadata in MongoDB.

## Development rules

- Work one feature or task at a time. Prioritize a working prototype over unnecessary polish and do not generate the whole application at once.
- Implement only requested or explicitly approved features. Avoid unnecessary refactoring of working code.
- Inspect existing files before changing them and keep architecture consistent.
- Test each implemented feature before moving to the next. Report test results honestly; never claim unrun tests passed.
- Clearly distinguish implemented behavior from planned or incomplete work. Update relevant documentation when behavior changes.
- Explain significant technical decisions in beginner-friendly language.
- If blocked, propose the simplest practical alternative. If interrupted, record enough progress for another agent to continue.

## Git workflow

- Before major, risky changes or new features, remind the user to create a Git checkpoint and provide exact commands with a brief explanation.
- After a feature works and is tested, remind the user to commit and provide exact commands.
- Never commit automatically. Never push to GitHub without explicit permission.
- Check changed files before recommending a commit; avoid including unrelated files or secrets.

## Task workflow

For each task:

1. Inspect the current project.
2. Give a short implementation plan.
3. Implement only the requested task.
4. Test it and report results honestly.
5. List created or changed files and remaining issues.
6. Update `docs/DEVELOPMENT_PROGRESS.md`.
7. Stop and wait for the next instruction.

## Current setup boundary

The initial setup task creates only `AGENTS.md`, `README.md`, and `docs/DEVELOPMENT_PROGRESS.md`. Do not create application code, frontend or backend folders, or install packages until asked.
