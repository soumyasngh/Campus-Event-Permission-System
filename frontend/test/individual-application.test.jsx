import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const {
  createApplicationMock,
  createTeamMock,
  searchStudentsMock,
  createDraftMock,
  fetchDraftMock,
  submitDraftMock,
  updateDraftMock,
  fetchApplicationsMock,
} = vi.hoisted(() => ({
  createApplicationMock: vi.fn(),
  createTeamMock: vi.fn(),
  searchStudentsMock: vi.fn(),
  createDraftMock: vi.fn(),
  fetchDraftMock: vi.fn(),
  submitDraftMock: vi.fn(),
  updateDraftMock: vi.fn(),
  fetchApplicationsMock: vi.fn(),
}));

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    session: { token: 'student-test-token' },
    user: { id: 'student-1', name: 'Jordan Lee', role: 'STUDENT' },
    logout: vi.fn(),
  }),
}));

vi.mock('../src/services/applications.js', () => ({
  createIndividualApplication: createApplicationMock,
  createTeamApplication: createTeamMock,
  createIndividualDraft: createDraftMock,
  fetchIndividualDraft: fetchDraftMock,
  submitIndividualDraft: submitDraftMock,
  updateIndividualDraft: updateDraftMock,
  fetchMyApplications: fetchApplicationsMock,
  searchStudents: searchStudentsMock,
}));

import NewIndividualApplicationPage from '../src/pages/Student/NewIndividualApplicationPage.jsx';
import ApplicationTypeSelectionPage from '../src/pages/Student/ApplicationTypeSelectionPage.jsx';
import StudentDashboard from '../src/pages/Student/StudentDashboard.jsx';
import { validateIndividualApplication } from '../src/utils/individualApplicationValidation.js';

afterEach(() => cleanup());

const fillRequiredFields = () => {
  const values = {
    'Event name': 'Annual Research Forum',
    'Event type': 'Academic conference',
    Organizer: 'Science Department',
    'Event location': 'College Auditorium',
    'Start date': '2027-04-12',
    'End date': '2027-04-14',
    Purpose: 'Present my project and attend the sessions.',
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  return values;
};

const renderApplicationFlow = (initialEntry = '/student/applications/new') => render(
  <MemoryRouter initialEntries={[initialEntry]}>
    <Routes>
      <Route path="/student" element={<StudentDashboard />} />
      <Route path="/student/applications/choose" element={<ApplicationTypeSelectionPage />} />
      <Route path="/student/applications/new" element={<NewIndividualApplicationPage />} />
      <Route path="/student/applications/team" element={<NewIndividualApplicationPage teamMode />} />
      <Route path="/student/applications/drafts/:applicationId" element={<NewIndividualApplicationPage />} />
    </Routes>
  </MemoryRouter>,
);

const createdApplication = {
  applicationId: 'application-1',
  applicationType: 'INDIVIDUAL',
  eventName: 'Annual Research Forum',
  eventType: 'Academic conference',
  startDate: '2027-04-12T00:00:00.000Z',
  endDate: '2027-04-14T00:00:00.000Z',
  createdAt: '2027-03-01T10:00:00.000Z',
  status: 'PENDING_TG',
};

describe('individual application form', () => {
  it('validates required inputs and rejects invalid or reversed dates', () => {
    const empty = {
      eventName: '', eventType: '', organizer: '', eventLocation: '',
      startDate: '', endDate: '', purpose: '', description: '',
    };
    expect(Object.keys(validateIndividualApplication(empty))).toHaveLength(7);
    expect(validateIndividualApplication({
      ...empty,
      eventName: 'Event', eventType: 'Seminar', organizer: 'College', eventLocation: 'Hall',
      purpose: 'Attend', startDate: '2027-04-15', endDate: '2027-04-14',
    }).endDate).toBe('End date cannot be before the start date.');
    expect(validateIndividualApplication({
      ...empty,
      eventName: 'Event', eventType: 'Seminar', organizer: 'College', eventLocation: 'Hall',
      purpose: 'Attend', startDate: '2027-02-30', endDate: '2027-03-01',
    }).startDate).toBe('Enter a valid start date.');
  });

  it('submits an individual application, returns to the dashboard, and refreshes its list', async () => {
    fetchApplicationsMock.mockResolvedValueOnce([]).mockResolvedValueOnce([createdApplication]);
    createApplicationMock.mockResolvedValue(createdApplication);
    renderApplicationFlow('/student');

    fireEvent.click(await screen.findByRole('link', { name: 'New Application' }));
    fireEvent.click(await screen.findByRole('link', { name: /^Individual Application/ }));
    const values = fillRequiredFields();
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: '  A short event description.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));

    expect((await screen.findByRole('status')).textContent).toContain('Application submitted successfully.');
    expect(createApplicationMock).toHaveBeenCalledWith('student-test-token', {
      eventName: values['Event name'],
      eventType: values['Event type'],
      organizer: values.Organizer,
      eventLocation: values['Event location'],
      startDate: values['Start date'],
      endDate: values['End date'],
      purpose: values.Purpose,
      description: '  A short event description.  ',
    });
    expect(await screen.findByText('Annual Research Forum')).toBeTruthy();
    await waitFor(() => expect(fetchApplicationsMock).toHaveBeenCalledTimes(2));
  });

  it('does not call the API for invalid form values and shows inline errors', () => {
    renderApplicationFlow();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(screen.getAllByText('This field is required.')).toHaveLength(7);
    expect(createApplicationMock).not.toHaveBeenCalled();
  });

  it('shows backend errors and keeps the student on the form', async () => {
    createApplicationMock.mockRejectedValue({ response: { data: { message: 'An active Student record is required.' } } });
    renderApplicationFlow();
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect((await screen.findByRole('alert')).textContent).toContain('An active Student record is required.');
    expect(screen.getByRole('heading', { name: 'Request event permission' })).toBeTruthy();
  });

  it('shows a network error without navigating or claiming success', async () => {
    createApplicationMock.mockRejectedValue(new Error('Network Error'));
    renderApplicationFlow();
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Unable to reach the server');
    expect(screen.queryByText('Application submitted successfully.')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Request event permission' })).toBeTruthy();
  });

  it('saves a partial application as a draft and returns to the dashboard', async () => {
    fetchApplicationsMock.mockResolvedValue([]);
    createDraftMock.mockResolvedValue({ applicationId: 'draft-1', status: 'DRAFT' });
    renderApplicationFlow();
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Still planning' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect((await screen.findByRole('status')).textContent).toContain('Draft saved.');
    expect(createDraftMock).toHaveBeenCalledWith('student-test-token', expect.objectContaining({ eventName: 'Still planning' }));
  });

  it('shows a draft-save API error without leaving the form', async () => {
    createDraftMock.mockRejectedValue({ response: { data: { message: 'Unable to save draft.' } } });
    renderApplicationFlow();
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Still planning' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Unable to save draft.');
    expect(screen.getByDisplayValue('Still planning')).toBeTruthy();
  });

  it('offers both application types and opens team creation', async () => {
    fetchApplicationsMock.mockResolvedValue([]);
    renderApplicationFlow('/student');
    fireEvent.click(await screen.findByRole('link', { name: 'New Application' }));
    expect(screen.getByRole('link', { name: /^Individual Application/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: /^Team Application/ }));
    expect(await screen.findByRole('heading', { name: 'Team members' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save as Draft' })).toBeNull();
  });

  it('searches students, keeps selections across searches, prevents duplicates, removes members, and submits their Student IDs', async () => {
    fetchApplicationsMock.mockResolvedValueOnce([]).mockResolvedValueOnce([createdApplication]);
    const sam = {
      studentId: '507f1f77bcf86cd799439011', name: 'Sam Patel', enrollmentNumber: 'ENR-101',
      departmentName: 'Computing', academicYear: 2, section: 'A',
    };
    const taylor = {
      studentId: '507f1f77bcf86cd799439012', name: 'Taylor Chen', enrollmentNumber: 'ENR-102',
      departmentName: 'Physics', academicYear: 3, section: 'B',
    };
    searchStudentsMock.mockResolvedValueOnce([sam]).mockResolvedValueOnce([sam, taylor]);
    createTeamMock.mockResolvedValue({ applicationId: 'team-application-1', status: 'PENDING_TG' });
    renderApplicationFlow('/student');
    fireEvent.click(await screen.findByRole('link', { name: 'New Application' }));
    fireEvent.click(screen.getByRole('link', { name: /^Team Application/ }));
    expect(within(screen.getByRole('list', { name: 'Selected team members' })).getByText('Jordan Lee')).toBeTruthy();

    const searchInput = screen.getByLabelText('Search students by name or enrollment number');
    fireEvent.change(searchInput, { target: { value: '  Sam  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search students' }));
    expect(await screen.findByText('Sam Patel')).toBeTruthy();
    expect(screen.queryByText(sam.studentId)).toBeNull();
    expect(searchStudentsMock).toHaveBeenNthCalledWith(1, 'student-test-token', 'Sam');
    expect(screen.getByText(/Computing · Year 2 · Section A/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Sam Patel' }));

    fireEvent.change(searchInput, { target: { value: 'Taylor' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search students' }));
    expect(await screen.findByText('Taylor Chen')).toBeTruthy();
    expect(screen.getAllByText('Sam Patel')).toHaveLength(2);
    expect(searchStudentsMock).toHaveBeenNthCalledWith(2, 'student-test-token', 'Taylor');
    expect(screen.getByRole('button', { name: 'Added' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add Taylor Chen' }));
    expect(within(screen.getByRole('list', { name: 'Selected team members' })).getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Taylor Chen' }));
    expect(within(screen.getByRole('list', { name: 'Selected team members' })).getAllByRole('listitem')).toHaveLength(2);

    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect((await screen.findByRole('status')).textContent).toContain('Application submitted successfully.');
    expect(await screen.findByText('Annual Research Forum')).toBeTruthy();
    await waitFor(() => expect(fetchApplicationsMock).toHaveBeenCalledTimes(2));
    expect(createTeamMock).toHaveBeenCalledWith('student-test-token', expect.objectContaining({
      eventName: 'Annual Research Forum',
    }), [sam.studentId]);
  });

  it('shows team submission loading and errors without claiming success', async () => {
    let rejectSubmission;
    createTeamMock.mockReturnValue(new Promise((resolve, reject) => { rejectSubmission = reject; }));
    renderApplicationFlow('/student/applications/team');
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    const submitButton = screen.getByRole('button', { name: /Submitting/ });
    expect(submitButton.disabled).toBe(true);
    expect(createTeamMock).toHaveBeenCalledTimes(1);
    rejectSubmission({ response: { data: { message: 'A participant is inactive.' } } });
    expect((await screen.findByRole('alert')).textContent).toContain('A participant is inactive.');
    expect(screen.queryByText('Application submitted successfully.')).toBeNull();
  });

  it('loads a saved draft, updates it, and submits it from its draft route', async () => {
    const draft = {
      applicationId: 'draft-1',
      eventName: 'Annual Research Forum', eventType: 'Academic conference', organizer: 'Science Department',
      eventLocation: 'College Auditorium', startDate: '2027-04-12', endDate: '2027-04-14',
      purpose: 'Present my project and attend the sessions.', description: '',
    };
    fetchApplicationsMock.mockResolvedValue([{ ...createdApplication, status: 'PENDING_TG' }]);
    fetchDraftMock.mockResolvedValue(draft);
    updateDraftMock.mockResolvedValue(draft);
    submitDraftMock.mockResolvedValue({ applicationId: 'draft-1', status: 'PENDING_TG' });
    renderApplicationFlow('/student/applications/drafts/draft-1');
    expect(await screen.findByDisplayValue('Annual Research Forum')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect((await screen.findByRole('status')).textContent).toContain('Application submitted successfully.');
    expect(updateDraftMock).toHaveBeenCalledWith('student-test-token', 'draft-1', expect.objectContaining({ eventName: 'Annual Research Forum' }));
    expect(submitDraftMock).toHaveBeenCalledWith('student-test-token', 'draft-1');
  });

  it('prevents a second submission while the first request is pending', async () => {
    let completeRequest;
    fetchApplicationsMock.mockResolvedValue([]);
    createApplicationMock.mockReturnValue(new Promise((resolve) => { completeRequest = resolve; }));
    renderApplicationFlow();
    fillRequiredFields();
    const submitButton = screen.getByRole('button', { name: 'Submit application' });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);
    expect(createApplicationMock).toHaveBeenCalledTimes(1);
    expect((await screen.findByRole('button', { name: 'Submitting…' })).disabled).toBe(true);
    completeRequest(createdApplication);
    await screen.findByRole('status');
  });

  it('confirms before discarding entered data from the return navigation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderApplicationFlow();
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'In progress' } });
    fireEvent.click(screen.getByRole('button', { name: /Back to dashboard/ }));
    expect(screen.getByDisplayValue('In progress')).toBeTruthy();
  });
});
