import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { fetchPendingMock, decideMock, authState } = vi.hoisted(() => ({
  fetchPendingMock: vi.fn(),
  decideMock: vi.fn(),
  authState: { session: { token: 'tg-token' }, user: { id: 'tg-1', name: 'Taylor Quinn', role: 'TEACHER_GUARDIAN' }, logout: vi.fn() },
}));

vi.mock('../src/context/AuthContext.jsx', () => ({ useAuth: () => authState }));
vi.mock('../src/services/applications.js', () => ({
  fetchTgPendingApplications: fetchPendingMock,
  decideTgApplication: decideMock,
}));

import TeacherGuardianPage from '../src/pages/TeacherGuardian/TeacherGuardianPage.jsx';
import ProtectedRoute from '../src/routes/ProtectedRoute.jsx';

const pendingApplication = (overrides = {}) => ({
  applicationId: 'application-1',
  status: 'PENDING_TG',
  applicationType: 'TEAM',
  eventName: 'Campus Innovation Forum',
  eventType: 'Conference',
  organizer: 'Academic Council',
  eventLocation: 'Main Hall',
  startDate: '2027-04-12T09:00:00.000Z',
  endDate: '2027-04-12T17:00:00.000Z',
  purpose: 'Present the team project',
  description: 'A short project presentation.',
  createdAt: '2027-03-01T10:00:00.000Z',
  creator: { id: 'student-1', name: 'Avery MockE2E', enrollmentNumber: 'MOCK-2026-001' },
  participants: [
    { id: 'student-1', name: 'Avery MockE2E', enrollmentNumber: 'MOCK-2026-001' },
    { id: 'student-2', name: 'Bailey MockE2E', enrollmentNumber: 'MOCK-2026-002' },
  ],
  ...overrides,
});

const renderPage = (path = '/teacher-guardian') => render(
  <MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/teacher-guardian" element={<TeacherGuardianPage />} />
    <Route path="/teacher-guardian/pending" element={<TeacherGuardianPage />} />
  </Routes></MemoryRouter>,
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  authState.session = { token: 'tg-token' };
  authState.user = { id: 'tg-1', name: 'Taylor Quinn', role: 'TEACHER_GUARDIAN' };
  fetchPendingMock.mockReset();
  decideMock.mockReset();
});

describe('Teacher Guardian dashboard and application review', () => {
  it('shows a personalized dashboard and loading state while requesting pending applications', () => {
    fetchPendingMock.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText('Welcome back, Taylor Quinn')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Loading pending applications');
    expect(screen.getByRole('navigation', { name: 'Teacher Guardian navigation' })).toBeTruthy();
  });

  it('renders pending counts and application summary from the TG API', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication(), pendingApplication({ applicationId: 'application-2', applicationType: 'INDIVIDUAL', eventName: 'Research Workshop' })]);
    renderPage();
    const summary = await screen.findByRole('region', { name: 'Application summary' });
    expect(within(summary).getByText('Total pending applications').parentElement.querySelector('p.text-3xl').textContent).toBe('2');
    expect(within(summary).getByText('Awaiting your review').parentElement.querySelector('p.text-3xl').textContent).toBe('2');
    expect(screen.getByText('Campus Innovation Forum')).toBeTruthy();
    expect(screen.getAllByText('Avery MockE2E · MOCK-2026-001')).toHaveLength(2);
    expect(screen.getByText(/Team · Conference/)).toBeTruthy();
    expect(screen.getByText(/Review history is not available/)).toBeTruthy();
    expect(fetchPendingMock).toHaveBeenCalledWith('tg-token');
  });

  it('shows an empty state and supports refresh', async () => {
    fetchPendingMock.mockResolvedValue([]);
    renderPage('/teacher-guardian/pending');
    expect(await screen.findByText('No pending applications')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(fetchPendingMock).toHaveBeenCalledTimes(2));
  });

  it('shows request errors and retries', async () => {
    fetchPendingMock.mockRejectedValueOnce({ response: { data: { message: 'Please try signing in again.' } } })
      .mockResolvedValueOnce([pendingApplication()]);
    renderPage();
    expect((await screen.findByRole('alert')).textContent).toContain('Please try signing in again.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Campus Innovation Forum')).toBeTruthy();
    expect(fetchPendingMock).toHaveBeenCalledTimes(2);
  });

  it('opens complete application details and lists creator and team participants safely', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication()]);
    renderPage('/teacher-guardian/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Application application-1')).toBeTruthy();
    expect(within(dialog).getByText('Academic Council')).toBeTruthy();
    expect(within(dialog).getByText('Main Hall')).toBeTruthy();
    expect(within(dialog).getByText('Present the team project')).toBeTruthy();
    expect(within(dialog).getByText('Avery MockE2E · MOCK-2026-001')).toBeTruthy();
    expect(within(dialog).getByText('Bailey MockE2E')).toBeTruthy();
    expect(within(dialog).getAllByText('Not provided by the review API')).toHaveLength(2);
    expect(dialog.textContent).not.toContain('password');
  });

  it('confirms approval, calls the decision API once, and removes the decided application', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication()]);
    decideMock.mockResolvedValue({ applicationId: 'application-1', status: 'PENDING_HOD' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/teacher-guardian/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve and forward' }));
    expect(confirm).toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Application approved and forwarded to the HOD.');
    expect(decideMock).toHaveBeenCalledWith('tg-token', 'application-1', 'APPROVE', '');
    expect(screen.queryByText('Campus Innovation Forum')).toBeNull();
  });

  it('requires a rejection reason, trims it for decision, and confirms rejection', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication()]);
    decideMock.mockResolvedValue({ applicationId: 'application-1', status: 'REJECTED' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/teacher-guardian/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Enter a reason before rejecting this application.')).toBeTruthy();
    expect(decideMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Rejection reason/), { target: { value: '  Incomplete approval letter  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(confirm).toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Application rejected successfully.');
    expect(decideMock).toHaveBeenCalledWith('tg-token', 'application-1', 'REJECT', 'Incomplete approval letter');
  });

  it('prevents duplicate decisions while a request is pending', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication()]);
    decideMock.mockReturnValue(new Promise(() => {}));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/teacher-guardian/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    const approve = screen.getByRole('button', { name: 'Approve and forward' });
    fireEvent.click(approve);
    await waitFor(() => expect(approve.disabled).toBe(true));
    fireEvent.click(approve);
    expect(decideMock).toHaveBeenCalledTimes(1);
  });

  it('shows a decision API error and keeps the application available for retry', async () => {
    fetchPendingMock.mockResolvedValue([pendingApplication()]);
    decideMock.mockRejectedValue({ response: { data: { message: 'Application is no longer pending for your review.' } } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/teacher-guardian/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve and forward' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Application is no longer pending for your review.');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getAllByText('Campus Innovation Forum')).toHaveLength(2);
  });
});

describe('Teacher Guardian protected route', () => {
  const renderProtected = () => render(<MemoryRouter initialEntries={['/tg']}><Routes>
    <Route path="/tg" element={<ProtectedRoute allowedRole="TEACHER_GUARDIAN"><p>TG protected content</p></ProtectedRoute>} />
    <Route path="/login" element={<p>Login page</p>} />
    <Route path="/student" element={<p>Student landing page</p>} />
  </Routes></MemoryRouter>);

  it('redirects unauthenticated users to login', () => {
    authState.session = null;
    authState.user = null;
    renderProtected();
    expect(screen.getByText('Login page')).toBeTruthy();
  });

  it('redirects non-TG users to their own role landing page', () => {
    authState.session = { token: 'student-token', user: { role: 'STUDENT' } };
    authState.user = { role: 'STUDENT' };
    renderProtected();
    expect(screen.getByText('Student landing page')).toBeTruthy();
  });

  it('allows an authenticated TG user', () => {
    authState.session = { token: 'tg-token', user: { role: 'TEACHER_GUARDIAN' } };
    authState.user = { role: 'TEACHER_GUARDIAN' };
    renderProtected();
    expect(screen.getByText('TG protected content')).toBeTruthy();
  });
});
