import { Link } from 'react-router-dom';
import RoleLayout from '../../layouts/RoleLayout.jsx';

function ApplicationTypeSelectionPage() {
  return (
    <RoleLayout>
      <div className="mx-auto max-w-3xl py-8 sm:py-10">
        <Link className="text-sm font-medium text-blue-700 hover:text-blue-900" to="/student">← Back to dashboard</Link>
        <header className="mb-7 mt-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">New application</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Choose an application type</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Start an application for yourself or include other students in one team request.</p>
        </header>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" to="/student/applications/new">
            <h2 className="text-lg font-semibold text-slate-900">Individual Application</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Request permission for your own event participation. Individual drafts are available.</p>
          </Link>
          <Link className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" to="/student/applications/team">
            <h2 className="text-lg font-semibold text-slate-900">Team Application</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Search for other active students and submit one request for your team.</p>
          </Link>
        </div>
      </div>
    </RoleLayout>
  );
}

export default ApplicationTypeSelectionPage;
