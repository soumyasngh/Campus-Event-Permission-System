import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { fetchPendingMock, decideMock, authState } = vi.hoisted(() => ({
  fetchPendingMock: vi.fn(),
  decideMock: vi.fn(),
  authState: {
    session: { token: 'hod-token', user: { role: 'HOD' } },
    user: { id: 'hod-1', name: 'Hayden Reed', role: 'HOD' },
    logout: vi.fn(),
  },
}));

vi.mock('../src/context/AuthContext.jsx', () => ({ useAuth: () => authState }));
vi.mock('../src/services/applications.js', () => ({
  fetchHodPendingApplications: fetchPendingMock,
  decideHodApplication: decideMock,
}));

import HodPage from '../src/pages/HOD/HodPage.jsx';
import ProtectedRoute from '../src/routes/ProtectedRoute.jsx';

const application = (overrides = {}) => ({
  applicationId: 'hod-application-1',
  status: 'PENDING_HOD',
  applicationType: 'TEAM',
  eventName: 'Department Research Symposium',
  eventType: 'Conference',
  organizer: 'Research Committee',
  eventLocation: 'Science Building',
  startDate: '2027-05-16T09:00:00.000Z',
  endDate: '2027-05-16T17:00:00.000Z',
  purpose: 'Present department research',
  description: 'Team presentation details.',
  createdAt: '2027-04-01T10:00:00.000Z',
  creator: { id: 'student-1', name: 'Avery MockE2E', enrollmentNumber: 'MOCK-2026-001' },
  participants: [
    { id: 'student-1', name: 'Avery MockE2E', enrollmentNumber: 'MOCK-2026-001' },
    { id: 'student-2', name: 'Bailey MockE2E', enrollmentNumber: 'MOCK-2026-002' },
  ],
  ...overrides,
});

const renderPage = (path = '/hod') => render(
  <MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/hod" element={<HodPage />} />
    <Route path="/hod/pending" element={<HodPage />} />
  </Routes></MemoryRouter>,
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  authState.session = { token: 'hod-token', user: { role: 'HOD' } };
  authState.user = { id: 'hod-1', name: 'Hayden Reed', role: 'HOD' };
  fetchPendingMock.mockReset();
  decideMock.mockReset();
});

describe('HOD dashboard and application review', () => {
  it('renders the personalized dashboard and loading state', () => {
    fetchPendingMock.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText('Welcome back, Hayden Reed')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Loading pending applications');
    expect(screen.getByRole('navigation', { name: 'HOD navigation' })).toBeTruthy();
  });

  it('fetches and renders department pending applications and summary counts', async () => {
    fetchPendingMock.mockResolvedValue([application(), application({ applicationId: 'hod-application-2', applicationType: 'INDIVIDUAL', eventName: 'Individual Lecture' })]);
    renderPage();
    const summary = await screen.findByRole('region', { name: 'Application summary' });
    expect(within(summary).getByText('Total pending applications').parentElement.querySelector('p.text-3xl').textContent).toBe('2');
    expect(within(summary).getByText('Awaiting your review').parentElement.querySelector('p.text-3xl').textContent).toBe('2');
    expect(screen.getByText('Department Research Symposium')).toBeTruthy();
    expect(screen.getAllByText('Avery MockE2E · MOCK-2026-001')).toHaveLength(2);
    expect(screen.getByText(/Team · Conference/)).toBeTruthy();
    expect(screen.getByText(/Review history and Teacher Guardian approval details are not available/)).toBeTruthy();
    expect(fetchPendingMock).toHaveBeenCalledWith('hod-token');
  });

  it('shows an empty state and supports refresh', async () => {
    fetchPendingMock.mockResolvedValue([]);
    renderPage('/hod/pending');
    expect(await screen.findByText('No pending applications')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(fetchPendingMock).toHaveBeenCalledTimes(2));
  });

  it('shows pending-list API errors and retries', async () => {
    fetchPendingMock.mockRejectedValueOnce({ response: { status: 403, data: { message: 'HOD is not assigned to an active department.' } } })
      .mockResolvedValueOnce([application()]);
    renderPage();
    expect((await screen.findByRole('alert')).textContent).toContain('HOD is not assigned to an active department.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Department Research Symposium')).toBeTruthy();
    expect(fetchPendingMock).toHaveBeenCalledTimes(2);
  });

  it('opens application details with creator and team participants and labels unavailable API fields', async () => {
    fetchPendingMock.mockResolvedValue([application()]);
    renderPage('/hod/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Application hod-application-1')).toBeTruthy();
    expect(within(dialog).getByText('Research Committee')).toBeTruthy();
    expect(within(dialog).getByText('Science Building')).toBeTruthy();
    expect(within(dialog).getByText('Present department research')).toBeTruthy();
    expect(within(dialog).getByText('Team presentation details.')).toBeTruthy();
    expect(within(dialog).getByText('Avery MockE2E · MOCK-2026-001')).toBeTruthy();
    expect(within(dialog).getByText('Bailey MockE2E')).toBeTruthy();
    expect(within(dialog).getAllByText('Not provided by the HOD review API')).toHaveLength(2);
    expect(within(dialog).getByText(/Approval metadata is not provided/)).toBeTruthy();
  });

  it('confirms approval, calls the API and removes the application from pending', async () => {
    fetchPendingMock.mockResolvedValue([application()]);
    decideMock.mockResolvedValue({ applicationId: 'hod-application-1', status: 'APPROVED' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/hod/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(confirm).toHaveBeenCalledWith('Approve this application?');
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Application approved successfully.');
    expect(decideMock).toHaveBeenCalledWith('hod-token', 'hod-application-1', 'APPROVE', '');
    expect(screen.queryByText('Department Research Symposium')).toBeNull();
  });

  it('requires a non-empty rejection reason, trims it and confirms rejection', async () => {
    fetchPendingMock.mockResolvedValue([application()]);
    decideMock.mockResolvedValue({ applicationId: 'hod-application-1', status: 'REJECTED' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/hod/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.change(screen.getByLabelText(/Rejection reason/), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Enter a reason before rejecting this application.')).toBeTruthy();
    expect(decideMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Rejection reason/), { target: { value: '  Missing HOD approval documents  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(confirm).toHaveBeenCalledWith('Reject this application with the reason entered?');
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Application rejected successfully.');
    expect(decideMock).toHaveBeenCalledWith('hod-token', 'hod-application-1', 'REJECT', 'Missing HOD approval documents');
  });

  it('prevents a duplicate decision while the API request is pending', async () => {
    fetchPendingMock.mockResolvedValue([application()]);
    decideMock.mockReturnValue(new Promise(() => {}));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/hod/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    const approve = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(approve);
    await waitFor(() => expect(approve.disabled).toBe(true));
    fireEvent.click(approve);
    expect(decideMock).toHaveBeenCalledTimes(1);
  });

  it('shows decision errors and leaves the application available for retry', async () => {
    fetchPendingMock.mockResolvedValue([application()]);
    decideMock.mockRejectedValue({ response: { data: { message: 'Application is no longer pending for your review.' } } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage('/hod/pending');
    fireEvent.click(await screen.findByRole('button', { name: 'Review details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Application is no longer pending for your review.');
    expect(screen.getAllByText('Department Research Symposium')).toHaveLength(2);
  });
});

describe('HOD protected route', () => {
  const renderProtected = () => render(<MemoryRouter initialEntries={['/hod']}><Routes>
    <Route path="/hod" element={<ProtectedRoute allowedRole="HOD"><p>HOD protected content</p></ProtectedRoute>} />
    <Route path="/login" element={<p>Login page</p>} />
    <Route path="/student" element={<p>Student landing page</p>} />
  </Routes></MemoryRouter>);

  it('redirects unauthenticated users to login', () => {
    authState.session = null;
    authState.user = null;
    renderProtected();
    expect(screen.getByText('Login page')).toBeTruthy();
  });

  it('redirects non-HOD users to their role landing page', () => {
    authState.session = { token: 'student-token', user: { role: 'STUDENT' } };
    authState.user = { role: 'STUDENT' };
    renderProtected();
    expect(screen.getByText('Student landing page')).toBeTruthy();
  });

  it('allows an authenticated HOD user', () => {
    authState.session = { token: 'hod-token', user: { role: 'HOD' } };
    authState.user = { role: 'HOD' };
    renderProtected();
    expect(screen.getByText('HOD protected content')).toBeTruthy();
  });
});
