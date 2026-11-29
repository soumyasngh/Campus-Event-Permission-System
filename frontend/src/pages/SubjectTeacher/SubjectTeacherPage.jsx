import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import RoleLayout from '../../layouts/RoleLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  fetchSubjectTeacherApplication,
  fetchSubjectTeacherNotifications,
  markAttendanceConsidered,
} from '../../services/applications.js';

const dateTime = (value) => {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
};

const eventDates = ({ startDate, endDate }) => {
  const start = dateTime(startDate);
  const end = dateTime(endDate);
  return start === end ? start : `${start} – ${end}`;
};

const requestError = (error) => {
  if (error.response?.status === 401) return 'Your session may have expired. Please sign in again and retry.';
  return error.response?.data?.message || error.message || 'We could not complete the request. Please try again.';
};

function SummaryCard({ label, value, note, tone = 'slate' }) {
  const valueTone = { slate: 'text-slate-900', amber: 'text-amber-700', green: 'text-emerald-700' }[tone];
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className={`mt-2 text-3xl font-semibold ${valueTone}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </article>
  );
}

function Detail({ label, value }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm text-slate-900">{value || 'Unavailable'}</dd></div>;
}

function AcademicDetails({ academic }) {
  if (!academic) return 'Academic details unavailable';
  const year = academic.academicYear ? `Year ${academic.academicYear}` : 'Year unavailable';
  return `${academic.department || 'Department unavailable'} · ${year} · Section ${academic.section || 'unavailable'}`;
}

function ApplicationDetails({
  details,
  isLoading,
  error,
  onClose,
  onMarkAttendance,
  isMarking,
}) {
  if (isLoading) {
    return <DialogShell onClose={onClose}><p aria-live="polite" className="p-8 text-center text-sm text-slate-600" role="status">Loading application details…</p></DialogShell>;
  }
  if (error || !details) {
    return <DialogShell onClose={onClose}><div className="p-7"><p className="text-sm text-rose-800" role="alert">{error || 'Application details are unavailable.'}</p></div></DialogShell>;
  }

  const { application, notification, attendanceRecords = [], attendanceConsidered } = details;
  return (
    <DialogShell onClose={onClose} title={application.eventName}>
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Approved</span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${attendanceConsidered ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
            {attendanceConsidered ? 'Attendance considered' : 'Attendance pending'}
          </span>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Detail label="Application reference" value={application.applicationId} />
          <Detail label="Application type" value={application.applicationType === 'TEAM' ? 'Team' : 'Individual'} />
          <Detail label="Event type" value={application.eventType} />
          <Detail label="Organizer" value={application.organizer} />
          <Detail label="Location" value={application.eventLocation} />
          <Detail label="Event dates" value={eventDates(application)} />
          <Detail label="Submitted" value={dateTime(application.createdAt)} />
          <Detail label="Application status" value={application.status} />
          <div className="sm:col-span-2">
            <Detail label="Creator" value={`${application.creator?.name || 'Name unavailable'} · ${application.creator?.enrollmentNumber || 'Enrollment unavailable'} · ${AcademicDetails({ academic: application.creator?.academic })}`} />
          </div>
          <div className="sm:col-span-2"><Detail label="Purpose" value={application.purpose} /></div>
          {application.description && <div className="sm:col-span-2"><Detail label="Description" value={application.description} /></div>}
        </dl>

        {application.applicationType === 'TEAM' && (
          <section aria-labelledby="subject-teacher-participants-heading" className="mt-6 border-t border-slate-200 pt-5">
            <h3 className="font-semibold text-slate-900" id="subject-teacher-participants-heading">Team participants</h3>
            {application.participants?.length ? <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {application.participants.map((participant) => (
                <li className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:justify-between" key={participant.studentId}>
                  <span className="font-medium text-slate-800">{participant.name || 'Name unavailable'} · {participant.enrollmentNumber || 'Enrollment unavailable'}</span>
                  <span className="text-slate-600"><AcademicDetails academic={participant.academic} /></span>
                </li>
              ))}
            </ul> : <p className="mt-2 text-sm text-slate-600">Participant details are unavailable.</p>}
          </section>
        )}

        <section aria-labelledby="notification-heading" className="mt-6 border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900" id="notification-heading">Notification</h3>
          <p className="mt-2 text-sm text-slate-600">{notification.type.replaceAll('_', ' ').toLowerCase()} · received {dateTime(notification.createdAt)}</p>
          {notification.subjects?.length > 0 && <p className="mt-1 text-sm text-slate-600">Assigned subject(s): {notification.subjects.map(({ name, code }) => `${name} (${code})`).join(', ')}</p>}
        </section>

        <section className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">Attendance Considered</h3>
              <p className="mt-1 text-sm text-slate-600">{attendanceConsidered ? 'You have marked attendance as considered.' : 'Mark this after considering attendance for your assigned subject.'}</p>
            </div>
            <button
              className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={attendanceConsidered || isMarking}
              onClick={onMarkAttendance}
              type="button"
            >
              {isMarking ? 'Saving…' : attendanceConsidered ? 'Already considered' : 'Mark as considered'}
            </button>
          </div>
          {attendanceRecords.length > 0 && <div className="mt-4 rounded-lg bg-slate-50 p-4">
            <h4 className="text-sm font-semibold text-slate-800">Recorded by</h4>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {attendanceRecords.map((record, index) => <li key={`${record.subjectTeacher?.id ?? 'teacher'}-${record.consideredAt}-${index}`}>
                {record.subjectTeacher?.name || 'Subject Teacher'} · {dateTime(record.consideredAt)}
              </li>)}
            </ul>
          </div>}
        </section>
      </div>
    </DialogShell>
  );
}

function DialogShell({ children, onClose, title = 'Application details' }) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5" role="presentation">
      <section aria-label={title} aria-modal="true" className="max-h-[95vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:max-w-3xl sm:rounded-2xl" role="dialog">
        <header className="sticky top-0 flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5 sm:px-7">
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <button aria-label="Close application details" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onClose} type="button">Close</button>
        </header>
        {children}
      </section>
    </div>
  );
}

function NotificationCard({ item, onOpen }) {
  const { application, attendanceConsidered } = item;
  return (
    <li className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="truncate font-semibold text-slate-900">{application.eventName}</h3>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Approved</span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${attendanceConsidered ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-800'}`}>
            {attendanceConsidered ? 'Considered' : 'Attendance pending'}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{application.creator?.name || 'Student name unavailable'} · {application.creator?.enrollmentNumber || 'Enrollment unavailable'}</p>
        <p className="mt-1 text-sm text-slate-600">{application.applicationType === 'TEAM' ? 'Team' : 'Individual'} · {application.eventType} · {eventDates(application)}</p>
        <p className="mt-1 text-xs text-slate-500">Notification received {dateTime(item.createdAt)}</p>
      </div>
      <button className="shrink-0 self-start rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-50 sm:self-center" onClick={() => onOpen(application.applicationId)} type="button">View application</button>
    </li>
  );
}

function SubjectTeacherPage() {
  const { session, user } = useAuth();
  const location = useLocation();
  const notificationsOnly = location.pathname.endsWith('/notifications');
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [isMarking, setIsMarking] = useState(false);
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setNotifications(await fetchSubjectTeacherNotifications(session.token));
    } catch (requestErrorValue) {
      setError(requestError(requestErrorValue));
    } finally {
      setIsLoading(false);
    }
  }, [session.token]);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const recentNotifications = useMemo(() => notifications.slice(0, 5), [notifications]);
  const completedCount = notifications.filter(({ attendanceConsidered }) => attendanceConsidered).length;
  const pendingCount = notifications.length - completedCount;

  const openApplication = async (applicationId) => {
    setSelectedApplicationId(applicationId);
    setDetails(null);
    setDetailsError('');
    setActionError('');
    setDetailsLoading(true);
    try {
      setDetails(await fetchSubjectTeacherApplication(session.token, applicationId));
    } catch (requestErrorValue) {
      setDetailsError(requestError(requestErrorValue));
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleMarkAttendance = async () => {
    if (!details || isMarking || details.attendanceConsidered) return;
    if (!window.confirm('Mark attendance as considered for this application?')) return;
    setIsMarking(true);
    setActionError('');
    setFeedback('');
    try {
      const result = await markAttendanceConsidered(session.token, details.application.applicationId);
      const record = result.attendanceConsidered;
      setDetails((current) => ({
        ...current,
        attendanceConsidered: true,
        attendanceRecords: [...(current.attendanceRecords ?? []), record],
      }));
      setNotifications((current) => current.map((item) => item.application.applicationId === result.applicationId
        ? { ...item, attendanceConsidered: true, attendanceRecords: [...(item.attendanceRecords ?? []), record] }
        : item));
      setFeedback('Attendance marked as considered.');
    } catch (requestErrorValue) {
      setActionError(requestError(requestErrorValue));
    } finally {
      setIsMarking(false);
    }
  };

  const displayedNotifications = notificationsOnly ? notifications : recentNotifications;

  return (
    <RoleLayout>
      <div className="py-8 sm:py-10">
        <nav aria-label="Subject Teacher navigation" className="mb-8 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
          <Link aria-current={!notificationsOnly ? 'page' : undefined} className={`rounded-lg px-4 py-2 text-sm font-semibold ${!notificationsOnly ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`} to="/subject-teacher">Dashboard</Link>
          <Link aria-current={notificationsOnly ? 'page' : undefined} className={`rounded-lg px-4 py-2 text-sm font-semibold ${notificationsOnly ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`} to="/subject-teacher/notifications">Notifications</Link>
        </nav>

        <section>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">Subject Teacher</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Welcome back, {user?.name || 'Subject Teacher'}</h1>
          <p className="mt-2 text-slate-600">Review approved event applications for your assigned subjects and record when attendance has been considered.</p>
        </section>

        {feedback && <p className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">{feedback}</p>}
        {actionError && <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{actionError}</p>}

        {!notificationsOnly && <section aria-label="Subject Teacher summary" className="mt-8 grid gap-4 sm:grid-cols-3">
          <SummaryCard label="Total notifications" value={isLoading ? '—' : notifications.length} note="Approved applications for your assignments" />
          <SummaryCard label="Pending attendance" value={isLoading ? '—' : pendingCount} note="Waiting for your consideration" tone="amber" />
          <SummaryCard label="Completed" value={isLoading ? '—' : completedCount} note="Marked by you" tone="green" />
        </section>}

        <section aria-labelledby="subject-teacher-applications-heading" className="mt-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900" id="subject-teacher-applications-heading">{notificationsOnly ? 'Application notifications' : 'Recent applications'}</h2>
              <p className="mt-1 text-sm text-slate-600">Applications are ordered by newest notification first.</p>
            </div>
            <div className="flex gap-3">
              {!notificationsOnly && <Link className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white" to="/subject-teacher/notifications">View all</Link>}
              <button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60" disabled={isLoading} onClick={loadNotifications} type="button">{isLoading ? 'Refreshing…' : 'Refresh'}</button>
            </div>
          </div>

          {isLoading ? <div aria-live="polite" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600" role="status">Loading your notifications…</div>
            : error ? <div className="rounded-xl border border-rose-200 bg-white p-6" role="alert"><p className="font-medium text-rose-800">{error}</p><button className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" onClick={loadNotifications} type="button">Try again</button></div>
              : displayedNotifications.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><h3 className="text-lg font-semibold text-slate-900">No application notifications</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">HOD-approved applications assigned to your subjects will appear here.</p></div>
                : <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><ul className="divide-y divide-slate-200">{displayedNotifications.map((item) => <NotificationCard item={item} key={item.notificationId} onOpen={openApplication} />)}</ul></div>}
        </section>
      </div>

      {selectedApplicationId && <ApplicationDetails
        details={details}
        error={detailsError}
        isLoading={detailsLoading}
        isMarking={isMarking}
        onClose={() => { setSelectedApplicationId(null); setDetails(null); setActionError(''); }}
        onMarkAttendance={handleMarkAttendance}
      />}
    </RoleLayout>
  );
}

export default SubjectTeacherPage;
