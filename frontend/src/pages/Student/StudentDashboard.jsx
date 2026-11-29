import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import RoleLayout from '../../layouts/RoleLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchMyApplications } from '../../services/applications.js';
import { getApplicationSummary, getRecentApplications } from '../../utils/applicationSummary.js';

const statusLabels = {
  DRAFT: 'Draft',
  PENDING_TG: 'Pending TG review',
  PENDING_HOD: 'Pending HOD review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const statusClasses = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING_TG: 'bg-amber-100 text-amber-800',
  PENDING_HOD: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-rose-100 text-rose-800',
};

const formatDate = (date) => {
  if (!date || Number.isNaN(new Date(date).getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(date));
};

const formatEventDates = (application) => {
  const start = formatDate(application.startDate);
  const end = formatDate(application.endDate);
  return start === end ? start : `${start} – ${end}`;
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[status] ?? 'bg-slate-100 text-slate-700'}`}>
      {statusLabels[status] ?? status}
    </span>
  );
}

function SummaryCard({ label, value, detail, tone = 'slate' }) {
  const accent = {
    slate: 'text-slate-900',
    amber: 'text-amber-700',
    green: 'text-emerald-700',
    rose: 'text-rose-700',
  }[tone];
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className={`mt-2 text-3xl font-semibold ${accent}`}>{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </article>
  );
}

function StudentDashboard() {
  const { session, user } = useAuth();
  const location = useLocation();
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await fetchMyApplications(session.token);
      setApplications(data);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'We could not load your applications. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, [session.token]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const summary = useMemo(() => getApplicationSummary(applications), [applications]);
  const recentApplications = useMemo(() => getRecentApplications(applications), [applications]);

  return (
    <RoleLayout>
      <div className="py-8 sm:py-10">
        <section>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">Student dashboard</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Welcome back, {user?.name || 'Student'}
          </h1>
          <p className="mt-2 text-slate-600">Keep track of your campus event permission requests and their review progress.</p>
        </section>

        {location.state?.applicationSubmitted && (
          <p className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">
            Application submitted successfully.
          </p>
        )}
        {location.state?.draftSaved && (
          <p className="mt-6 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-800" role="status">
            Draft saved. You can continue it from your applications list.
          </p>
        )}

        <section aria-label="Application summary" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <SummaryCard label="Total applications" value={isLoading ? '—' : summary.total} />
          <SummaryCard label="Pending" value={isLoading ? '—' : summary.pending} detail="TG and HOD review" tone="amber" />
          <SummaryCard label="Approved" value={isLoading ? '—' : summary.approved} tone="green" />
          <SummaryCard label="Rejected" value={isLoading ? '—' : summary.rejected} tone="rose" />
          <SummaryCard label="Drafts" value={isLoading ? '—' : summary.drafts} detail="Not yet submitted" />
        </section>

        <section aria-labelledby="recent-applications-heading" className="mt-10">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900" id="recent-applications-heading">Recent applications</h2>
              <p className="mt-1 text-sm text-slate-600">Your latest permission requests.</p>
            </div>
            <Link
              className="shrink-0 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
              to="/student/applications/choose"
            >
              New Application
            </Link>
          </div>

          {isLoading ? (
            <div aria-live="polite" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600" role="status">
              Loading your applications…
            </div>
          ) : errorMessage ? (
            <div className="rounded-xl border border-rose-200 bg-white p-6" role="alert">
              <p className="font-medium text-rose-800">{errorMessage}</p>
              <button
                className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
                onClick={loadApplications}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : recentApplications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h3 className="text-lg font-semibold text-slate-900">No applications yet</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                Your event permission applications will appear here after you submit one.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <ul className="divide-y divide-slate-200">
                {recentApplications.map((application) => (
                  <li className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6" key={application.applicationId}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="truncate font-semibold text-slate-900">{application.eventName}</h3>
                        <StatusBadge status={application.status} />
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{application.eventType} · {formatEventDates(application)}</p>
                    </div>
                    <p className="shrink-0 text-sm text-slate-500">
                      {application.status === 'DRAFT' ? 'Created' : 'Submitted'} {formatDate(application.createdAt)}
                    </p>
                    {application.status === 'DRAFT' && (
                      <Link
                        className="shrink-0 text-sm font-semibold text-blue-700 hover:text-blue-900"
                        to={`/student/applications/drafts/${application.applicationId}`}
                      >
                        Continue draft
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </RoleLayout>
  );
}

export default StudentDashboard;
