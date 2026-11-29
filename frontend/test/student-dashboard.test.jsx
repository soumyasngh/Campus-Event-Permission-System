import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { fetchApplicationsMock } = vi.hoisted(() => ({ fetchApplicationsMock: vi.fn() }));

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    session: { token: 'student-test-token' },
    user: { id: 'student-1', name: 'Jordan Lee', role: 'STUDENT' },
    logout: vi.fn(),
  }),
}));

vi.mock('../src/services/applications.js', () => ({ fetchMyApplications: fetchApplicationsMock }));

import StudentDashboard from '../src/pages/Student/StudentDashboard.jsx';

const app = (id, status, day, eventName = `Event ${id}`) => ({
  applicationId: id,
  applicationType: 'INDIVIDUAL',
  eventName,
  eventType: 'Workshop',
  organizer: 'Campus Council',
  eventLocation: 'Main Hall',
  startDate: `2027-03-${String(day).padStart(2, '0')}T09:00:00.000Z`,
  endDate: `2027-03-${String(day).padStart(2, '0')}T17:00:00.000Z`,
  purpose: 'Attend the event',
  createdAt: `2027-02-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  status,
});

const renderDashboard = () => render(<MemoryRouter><StudentDashboard /></MemoryRouter>);

afterEach(() => cleanup());

describe('Student Dashboard', () => {
  it('shows loading state while the applications request is pending', () => {
    fetchApplicationsMock.mockReturnValue(new Promise(() => {}));
    renderDashboard();
    expect(screen.getByRole('status').textContent).toContain('Loading your applications');
    expect(screen.getByText('Welcome back, Jordan Lee')).toBeTruthy();
  });

  it('shows counts for all statuses and renders newest applications first', async () => {
    fetchApplicationsMock.mockResolvedValue([
      app('old-draft', 'DRAFT', 1),
      app('tg-pending', 'PENDING_TG', 2),
      app('hod-pending', 'PENDING_HOD', 3),
      app('approved', 'APPROVED', 4),
      app('rejected', 'REJECTED', 5),
      app('newest', 'PENDING_TG', 6, 'Newest Campus Forum'),
    ]);
    renderDashboard();

    expect(await screen.findByText('Newest Campus Forum')).toBeTruthy();
    const summary = screen.getByRole('region', { name: 'Application summary' });
    const countFor = (label) => within(summary).getByText(label).parentElement.querySelector('p.text-3xl').textContent;
    expect(countFor('Total applications')).toBe('6');
    expect(countFor('Pending')).toBe('3');
    expect(countFor('Approved')).toBe('1');
    expect(countFor('Rejected')).toBe('1');
    expect(countFor('Drafts')).toBe('1');
    expect(screen.getAllByText('Pending TG review')).toHaveLength(2);
    expect(screen.getByText('Pending HOD review')).toBeTruthy();
    expect(screen.getAllByText('Approved')).toHaveLength(2);
    expect(screen.getAllByText('Rejected')).toHaveLength(2);

    const renderedEvents = screen.getAllByRole('listitem');
    expect(renderedEvents).toHaveLength(5);
    expect(within(renderedEvents[0]).getByText('Newest Campus Forum')).toBeTruthy();
    expect(within(renderedEvents[1]).getByText('Event rejected')).toBeTruthy();
  });

  it('marks saved drafts and links each one to its continue route', async () => {
    fetchApplicationsMock.mockResolvedValue([app('draft-7', 'DRAFT', 7, 'Planning a Workshop')]);
    renderDashboard();
    const continueLink = await screen.findByRole('link', { name: 'Continue draft' });
    expect(continueLink.getAttribute('href')).toBe('/student/applications/drafts/draft-7');
    expect(screen.getByText('Draft')).toBeTruthy();
  });

  it('shows the empty state when the API returns no applications', async () => {
    fetchApplicationsMock.mockResolvedValue([]);
    renderDashboard();
    expect(await screen.findByText('No applications yet')).toBeTruthy();
    expect(screen.getByText(/will appear here after you submit one/i)).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows API errors and retries successfully when requested', async () => {
    fetchApplicationsMock
      .mockRejectedValueOnce({ response: { data: { message: 'Please sign in again.' } } })
      .mockResolvedValueOnce([app('retry-app', 'APPROVED', 7, 'Retry Success Event')]);
    renderDashboard();

    expect((await screen.findByRole('alert')).textContent).toContain('Please sign in again.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Retry Success Event')).toBeTruthy();
    expect(fetchApplicationsMock).toHaveBeenCalledTimes(2);
    expect(fetchApplicationsMock).toHaveBeenCalledWith('student-test-token');
  });
});
