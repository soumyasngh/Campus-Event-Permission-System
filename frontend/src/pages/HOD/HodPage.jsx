import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import RoleLayout from '../../layouts/RoleLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { decideHodApplication, fetchHodPendingApplications } from '../../services/applications.js';

const formatDateTime = (value) => {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
};

const formatEventDates = ({ startDate, endDate }) => {
  const start = formatDateTime(startDate);
  const end = formatDateTime(endDate);
  return start === end ? start : `${start} – ${end}`;
};

const getRequestError = (error) => {
  if (error.response?.status === 401) return 'Your session may have expired. Please sign in again and retry.';
  return error.response?.data?.message || error.message || 'We could not complete the request. Please try again.';
};

function SummaryCard({ label, value, note }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-900">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </article>
  );
}

function Detail({ label, value }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm text-slate-900">{value || 'Unavailable'}</dd></div>;
}

function HODApplicationDetails({ application, token, onClose, onDecided }) {
  const [rejectionReason, setRejectionReason] = useState('');
  const [validationError, setValidationError] = useState('');
  const [actionError, setActionError] = useState('');
  const [decision, setDecision] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitDecision = async (nextDecision) => {
    if (isSubmitting) return;
    const trimmedReason = rejectionReason.trim();
    if (nextDecision === 'REJECT' && !trimmedReason) {
      setValidationError('Enter a reason before rejecting this application.');
      return;
    }
    setValidationError('');
    const confirmation = nextDecision === 'APPROVE'
      ? 'Approve this application?'
      : 'Reject this application with the reason entered?';
    if (!window.confirm(confirmation)) return;

    setIsSubmitting(true);
    setDecision(nextDecision);
    setActionError('');
    try {
      const updated = await decideHodApplication(token, application.applicationId, nextDecision, trimmedReason);
      onDecided(updated);
    } catch (error) {
      setActionError(getRequestError(error));
      setDecision('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5" role="presentation">
      <section aria-labelledby="hod-application-detail-heading" aria-modal="true" className="max-h-[95vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-2xl sm:rounded-2xl sm:p-7" role="dialog">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-700">Application {application.applicationId}</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900" id="hod-application-detail-heading">{application.eventName}</h2>
          </div>
          <button aria-label="Close application details" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onClose} type="button">Close</button>
        </div>

        {actionError && <p className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{actionError}</p>}

        <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Detail label="Application type" value={application.applicationType === 'TEAM' ? 'Team' : 'Individual'} />
          <Detail label="Current status" value="Pending HOD review" />
          <Detail label="Event type" value={application.eventType} />
          <Detail label="Organizer" value={application.organizer} />
          <Detail label="Location" value={application.eventLocation} />
          <Detail label="Event dates" value={formatEventDates(application)} />
          <Detail label="Submitted" value={formatDateTime(application.createdAt)} />
          <Detail label="Creator" value={`${application.creator?.name || 'Name unavailable'} · ${application.creator?.enrollmentNumber || 'Enrollment unavailable'}`} />
          <Detail label="Department" value="Not provided by the HOD review API" />
          <Detail label="Class / section" value="Not provided by the HOD review API" />
          <Detail label="TG approval" value="Approval metadata is not provided by the HOD review API" />
          <div className="sm:col-span-2"><Detail label="Purpose" value={application.purpose} /></div>
          {application.description && <div className="sm:col-span-2"><Detail label="Description" value={application.description} /></div>}
        </dl>

        {application.applicationType === 'TEAM' && (
          <section aria-labelledby="hod-participants-heading" className="mt-6 border-t border-slate-200 pt-5">
            <h3 className="font-semibold text-slate-900" id="hod-participants-heading">Team participants</h3>
            {application.participants?.length ? (
              <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {application.participants.map((participant) => (
                  <li className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm" key={participant.id}>
                    <span className="font-medium text-slate-800">{participant.name || 'Name unavailable'}</span>
                    <span className="text-slate-600">{participant.enrollmentNumber || 'Enrollment unavailable'} · academic details not provided by the HOD review API</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-slate-600">Participant details are unavailable.</p>}
          </section>
        )}

        <section className="mt-6 border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900">Review decision</h3>
          <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="hod-rejection-reason">Rejection reason <span className="font-normal text-slate-500">(required to reject)</span></label>
          <textarea
            className="mt-2 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100"
            id="hod-rejection-reason"
            onChange={(event) => { setRejectionReason(event.target.value); setValidationError(''); }}
            placeholder="Explain why this application is being rejected"
            value={rejectionReason}
          />
          {validationError && <p className="mt-2 text-sm text-rose-700" role="alert">{validationError}</p>}
          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button className="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} onClick={() => submitDecision('REJECT')} type="button">
              {isSubmitting && decision === 'REJECT' ? 'Rejecting…' : 'Reject'}
            </button>
            <button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} onClick={() => submitDecision('APPROVE')} type="button">
              {isSubmitting && decision === 'APPROVE' ? 'Approving…' : 'Approve'}
            </button>
          </div>
        </section>
      </section>
    </div>
  );
}

function ApplicationCard({ application, onOpen }) {
  return (
    <li className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="truncate font-semibold text-slate-900">{application.eventName}</h3>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Pending HOD review</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{application.creator?.name || 'Student name unavailable'} · {application.creator?.enrollmentNumber || 'Enrollment unavailable'}</p>
        <p className="mt-1 text-xs text-slate-500">Department and class/section are not provided by the current HOD API.</p>
        <p className="mt-1 text-sm text-slate-600">{application.applicationType === 'TEAM' ? 'Team' : 'Individual'} · {application.eventType} · {formatEventDates(application)}</p>
        <p className="mt-1 text-xs text-slate-500">Submitted {formatDateTime(application.createdAt)}</p>
      </div>
      <button className="shrink-0 self-start rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-50 sm:self-center" onClick={() => onOpen(application)} type="button">Review details</button>
    </li>
  );
}

function HodPage() {
  const { session, user } = useAuth();
  const location = useLocation();
  const pendingOnly = location.pathname.endsWith('/pending');
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [feedback, setFeedback] = useState('');

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setApplications(await fetchHodPendingApplications(session.token));
    } catch (requestError) {
      setError(getRequestError(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [session.token]);

  useEffect(() => { loadApplications(); }, [loadApplications]);

  const recentApplications = useMemo(() => applications.slice(0, 5), [applications]);

  const handleDecision = (updated) => {
    setApplications((current) => current.filter(({ applicationId }) => applicationId !== updated.applicationId));
    setSelectedApplication(null);
    setFeedback(updated.status === 'REJECTED' ? 'Application rejected successfully.' : 'Application approved successfully.');
  };

  const displayedApplications = pendingOnly ? applications : recentApplications;

  return (
    <RoleLayout>
      <div className="py-8 sm:py-10">
        <nav aria-label="HOD navigation" className="mb-8 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
          <Link aria-current={!pendingOnly ? 'page' : undefined} className={`rounded-lg px-4 py-2 text-sm font-semibold ${!pendingOnly ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`} to="/hod">Dashboard</Link>
          <Link aria-current={pendingOnly ? 'page' : undefined} className={`rounded-lg px-4 py-2 text-sm font-semibold ${pendingOnly ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`} to="/hod/pending">Pending Applications</Link>
        </nav>

        <section>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">Head of Department</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Welcome back, {user?.name || 'HOD'}</h1>
          <p className="mt-2 text-slate-600">Review applications approved by Teacher Guardians in your department.</p>
        </section>

        {feedback && <p className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">{feedback}</p>}

        {!pendingOnly && <section aria-label="Application summary" className="mt-8 grid gap-4 sm:grid-cols-2">
          <SummaryCard label="Total pending applications" value={isLoading ? '—' : applications.length} note="For your active department" />
          <SummaryCard label="Awaiting your review" value={isLoading ? '—' : applications.length} note="Each listed item is pending HOD review" />
        </section>}

        <section aria-labelledby="hod-pending-heading" className="mt-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900" id="hod-pending-heading">{pendingOnly ? 'Pending applications' : 'Applications awaiting review'}</h2>
              <p className="mt-1 text-sm text-slate-600">Requests are ordered newest first.</p>
            </div>
            <div className="flex gap-3">
              {!pendingOnly && <Link className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white" to="/hod/pending">View all</Link>}
              <button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60" disabled={isLoading} onClick={loadApplications} type="button">{isLoading ? 'Refreshing…' : 'Refresh'}</button>
            </div>
          </div>

          {isLoading ? <div aria-live="polite" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600" role="status">Loading pending applications…</div>
            : error ? <div className="rounded-xl border border-rose-200 bg-white p-6" role="alert"><p className="font-medium text-rose-800">{error}</p><button className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" onClick={loadApplications} type="button">Try again</button></div>
              : displayedApplications.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><h3 className="text-lg font-semibold text-slate-900">No pending applications</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">Applications approved by your department's Teacher Guardians will appear here.</p></div>
                : <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><ul className="divide-y divide-slate-200">{displayedApplications.map((application) => <ApplicationCard application={application} key={application.applicationId} onOpen={setSelectedApplication} />)}</ul></div>}
        </section>

        {!pendingOnly && <p className="mt-7 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Review history and Teacher Guardian approval details are not available through the current HOD APIs.</p>}
      </div>
      {selectedApplication && <HODApplicationDetails application={selectedApplication} onClose={() => setSelectedApplication(null)} onDecided={handleDecision} token={session.token} />}
    </RoleLayout>
  );
}

export default HodPage;
