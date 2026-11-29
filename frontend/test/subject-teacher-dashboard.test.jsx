import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { fetchNotificationsMock, fetchApplicationMock, markAttendanceMock, authState } = vi.hoisted(() => ({
  fetchNotificationsMock: vi.fn(),
  fetchApplicationMock: vi.fn(),
  markAttendanceMock: vi.fn(),
  authState: {
    session: { token: 'subject-teacher-token', user: { role: 'SUBJECT_TEACHER' } },
    user: { id: 'teacher-1', name: 'Riley Chen', role: 'SUBJECT_TEACHER' },
    logout: vi.fn(),
  },
}));

vi.mock('../src/context/AuthContext.jsx', () => ({ useAuth: () => authState }));
vi.mock('../src/services/applications.js', () => ({
  fetchSubjectTeacherNotifications: fetchNotificationsMock,
  fetchSubjectTeacherApplication: fetchApplicationMock,
  markAttendanceConsidered: markAttendanceMock,
}));

import SubjectTeacherPage from '../src/pages/SubjectTeacher/SubjectTeacherPage.jsx';
import ProtectedRoute from '../src/routes/ProtectedRoute.jsx';

const app = (overrides = {}) => ({
  applicationId: 'approved-app-1',
  status: 'APPROVED',
  applicationType: 'TEAM',
  eventName: 'Research Symposium',
  eventType: 'Conference',
  organizer: 'Research Council',
  eventLocation: 'Science Hall',
  startDate: '2027-05-16T09:00:00.000Z',
  endDate: '2027-05-16T17:00:00.000Z',
  purpose: 'Present the project',
  description: 'Team research presentation.',
  createdAt: '2027-04-01T10:00:00.000Z',
  creator: {
    studentId: 'student-1', name: 'Avery Mock', enrollmentNumber: 'MOCK-001',
    academic: { department: 'Mock Department', academicYear: 3, section: 'A' },
  },
  participants: [
    { studentId: 'student-1', name: 'Avery Mock', enrollmentNumber: 'MOCK-001', academic: { department: 'Mock Department', academicYear: 3, section: 'A' } },
    { studentId: 'student-2', name: 'Bailey Mock', enrollmentNumber: 'MOCK-002', academic: { department: 'Mock Department', academicYear: 3, section: 'A' } },
  ],
  ...overrides,
});

const notice = (overrides = {}) => ({
  notificationId: 'notice-1',
  type: 'APPLICATION_APPROVED',
  createdAt: '2027-04-01T10:01:00.000Z',
  subjects: [{ name: 'Mock Computing', code: 'MC' }],
  application: app(),
  attendanceConsidered: false,
  attendanceRecords: [],
  ...overrides,
});

const details = (overrides = {}) => ({
  application: app(),
  notification: { notificationId: 'notice-1', type: 'APPLICATION_APPROVED', createdAt: '2027-04-01T10:01:00.000Z', subjects: [{ name: 'Mock Computing', code: 'MC' }] },
  attendanceConsidered: false,
  attendanceRecords: [],
  ...overrides,
});

const renderPage = (path = '/subject-teacher') => render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/subject-teacher" element={<SubjectTeacherPage />} />
  <Route path="/subject-teacher/notifications" element={<SubjectTeacherPage />} />
</Routes></MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  authState.session = { token: 'subject-teacher-token', user: { role: 'SUBJECT_TEACHER' } };
  authState.user = { id: 'teacher-1', name: 'Riley Chen', role: 'SUBJECT_TEACHER' };
  fetchNotificationsMock.mockReset();
  fetchApplicationMock.mockReset();
  markAttendanceMock.mockReset();
});

describe('Subject Teacher dashboard and Attendance Considered workflow', () => {
  it('renders a personalized dashboard and loading state', () => {
    fetchNotificationsMock.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText('Welcome back, Riley Chen')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Loading your notifications');
    expect(screen.getByRole('navigation', { name: 'Subject Teacher navigation' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Logout' })).toBeTruthy();
  });

  it('loads notifications and calculates pending and completed attendance counts', async () => {
    fetchNotificationsMock.mockResolvedValue([
      notice(),
      notice({ notificationId: 'notice-2', application: app({ applicationId: 'approved-app-2', applicationType: 'INDIVIDUAL', eventName: 'Guest Lecture' }), attendanceConsidered: true }),
    ]);
    renderPage();
    const summary = await screen.findByRole('region', { name: 'Subject Teacher summary' });
    expect(within(summary).getByText('Total notifications').parentElement.querySelector('p.text-3xl').textContent).toBe('2');
    expect(within(summary).getByText('Pending attendance').parentElement.querySelector('p.text-3xl').textContent).toBe('1');
    expect(within(summary).getByText('Completed').parentElement.querySelector('p.text-3xl').textContent).toBe('1');
    expect(screen.getByText('Research Symposium')).toBeTruthy();
    expect(screen.getAllByText('Avery Mock · MOCK-001')).toHaveLength(2);
    expect(fetchNotificationsMock).toHaveBeenCalledWith('subject-teacher-token');
  });

  it('shows an empty state and refreshes notifications', async () => {
    fetchNotificationsMock.mockResolvedValue([]);
    renderPage('/subject-teacher/notifications');
    expect(await screen.findByText('No application notifications')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(fetchNotificationsMock).toHaveBeenCalledTimes(2));
  });

  it('shows loading errors and retries', async () => {
    fetchNotificationsMock.mockRejectedValueOnce({ response: { data: { message: 'Could not load teacher notifications.' } } })
      .mockResolvedValueOnce([notice()]);
    renderPage();
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load teacher notifications.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Research Symposium')).toBeTruthy();
  });

  it('loads full application and participant details on request', async () => {
    fetchNotificationsMock.mockResolvedValue([notice()]);
    fetchApplicationMock.mockResolvedValue(details());
    renderPage('/subject-teacher/notifications');
    fireEvent.click(await screen.findByRole('button', { name: 'View application' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Research Council')).toBeTruthy();
    expect(within(dialog).getByText('Science Hall')).toBeTruthy();
    expect(within(dialog).getByText('Present the project')).toBeTruthy();
    expect(within(dialog).getByText('Team research presentation.')).toBeTruthy();
    expect(within(dialog).getAllByText(/Mock Department · Year 3 · Section A/)).toHaveLength(3);
    expect(within(dialog).getByText('Bailey Mock · MOCK-002')).toBeTruthy();
    expect(within(dialog).getByText(/Mock Computing \(MC\)/)).toBeTruthy();
    expect(fetchApplicationMock).toHaveBeenCalledWith('subject-teacher-token', 'approved-app-1');
  });

  it('confirms attendance consideration, submits once and updates the dashboard', async () => {
    fetchNotificationsMock.mockResolvedValue([notice()]);
    fetchApplicationMock.mockResolvedValue(details());
    markAttendanceMock.mockResolvedValue({
      applicationId: 'approved-app-1',
      attendanceConsidered: { subjectTeacher: { id: 'teacher-1', name: 'Riley Chen' }, consideredAt: '2027-04-02T12:00:00.000Z' },
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/subject-teacher/notifications');
    fireEvent.click(await screen.findByRole('button', { name: 'View application' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as considered' }));
    expect(confirm).toHaveBeenCalledWith('Mark attendance as considered for this application?');
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Attendance marked as considered.');
    expect(markAttendanceMock).toHaveBeenCalledWith('subject-teacher-token', 'approved-app-1');
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Already considered' }).disabled).toBe(true);
    expect(screen.getByText('Considered')).toBeTruthy();
  });

  it('prevents duplicate attendance submissions while a request is pending', async () => {
    fetchNotificationsMock.mockResolvedValue([notice()]);
    fetchApplicationMock.mockResolvedValue(details());
    markAttendanceMock.mockReturnValue(new Promise(() => {}));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/subject-teacher/notifications');
    fireEvent.click(await screen.findByRole('button', { name: 'View application' }));
    const dialog = await screen.findByRole('dialog');
    const action = within(dialog).getByRole('button', { name: 'Mark as considered' });
    fireEvent.click(action);
    await waitFor(() => expect(action.disabled).toBe(true));
    fireEvent.click(action);
    expect(markAttendanceMock).toHaveBeenCalledTimes(1);
  });

  it('shows attendance action errors without changing completion state', async () => {
    fetchNotificationsMock.mockResolvedValue([notice()]);
    fetchApplicationMock.mockResolvedValue(details());
    markAttendanceMock.mockRejectedValue({ response: { data: { message: 'Attendance has already been marked considered by you.' } } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/subject-teacher/notifications');
    fireEvent.click(await screen.findByRole('button', { name: 'View application' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mark as considered' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Attendance has already been marked considered by you.');
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as considered' }).disabled).toBe(false);
  });
});

describe('Subject Teacher protected route', () => {
  const renderProtected = () => render(<MemoryRouter initialEntries={['/subject-teacher']}><Routes>
    <Route path="/subject-teacher" element={<ProtectedRoute allowedRole="SUBJECT_TEACHER"><p>Subject Teacher content</p></ProtectedRoute>} />
    <Route path="/login" element={<p>Login page</p>} />
    <Route path="/student" element={<p>Student landing page</p>} />
  </Routes></MemoryRouter>);

  it('redirects unauthenticated users and disallows other roles', () => {
    authState.session = null;
    authState.user = null;
    renderProtected();
    expect(screen.getByText('Login page')).toBeTruthy();
  });

  it('redirects a non-subject-teacher to their own landing page', () => {
    authState.session = { token: 'student-token', user: { role: 'STUDENT' } };
    authState.user = { role: 'STUDENT' };
    renderProtected();
    expect(screen.getByText('Student landing page')).toBeTruthy();
  });

  it('allows a SUBJECT_TEACHER account', () => {
    authState.session = { token: 'subject-teacher-token', user: { role: 'SUBJECT_TEACHER' } };
    authState.user = { role: 'SUBJECT_TEACHER' };
    renderProtected();
    expect(screen.getByText('Subject Teacher content')).toBeTruthy();
  });
});
