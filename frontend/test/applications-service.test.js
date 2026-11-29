import { describe, expect, it, vi } from 'vitest';
import {
  createIndividualApplication,
  createIndividualDraft,
  createTeamApplication,
  fetchSubjectTeacherApplication,
  fetchSubjectTeacherNotifications,
  markAttendanceConsidered,
  decideHodApplication,
  decideTgApplication,
  fetchHodPendingApplications,
  fetchTgPendingApplications,
  fetchIndividualDraft,
  fetchMyApplications,
  searchStudents,
  submitIndividualDraft,
  updateIndividualDraft,
} from '../src/services/applications.js';

describe('application API services', () => {
  it('fetches Subject Teacher notifications and full application details', async () => {
    const notifications = [{ notificationId: 'notice-1', application: { applicationId: 'approved-1' } }];
    const details = { application: { applicationId: 'approved-1' }, notification: { notificationId: 'notice-1' }, attendanceRecords: [] };
    const client = {
      get: vi.fn()
        .mockResolvedValueOnce({ data: { success: true, data: { notifications } } })
        .mockResolvedValueOnce({ data: { success: true, data: details } }),
    };
    await expect(fetchSubjectTeacherNotifications('subject-teacher-token', client)).resolves.toEqual(notifications);
    await expect(fetchSubjectTeacherApplication('subject-teacher-token', 'approved-1', client)).resolves.toEqual(details);
    expect(client.get).toHaveBeenNthCalledWith(1, '/subject-teacher/notifications', {
      headers: { Authorization: 'Bearer subject-teacher-token' },
    });
    expect(client.get).toHaveBeenNthCalledWith(2, '/subject-teacher/applications/approved-1', {
      headers: { Authorization: 'Bearer subject-teacher-token' },
    });
  });

  it('marks attendance considered through the authenticated Subject Teacher API', async () => {
    const result = { applicationId: 'approved-1', attendanceConsidered: { consideredAt: '2027-04-02T10:00:00.000Z' } };
    const client = { patch: vi.fn().mockResolvedValue({ data: { success: true, data: result } }) };
    await expect(markAttendanceConsidered('subject-teacher-token', 'approved-1', client)).resolves.toEqual(result);
    expect(client.patch).toHaveBeenCalledWith('/subject-teacher/applications/approved-1/attendance-considered', {}, {
      headers: { Authorization: 'Bearer subject-teacher-token' },
    });
  });

  it('requests the TG pending endpoint using the authenticated session token', async () => {
    const applications = [{ applicationId: 'tg-app', status: 'PENDING_TG' }];
    const client = { get: vi.fn().mockResolvedValue({ data: { success: true, data: { applications } } }) };
    await expect(fetchTgPendingApplications('tg-token', client)).resolves.toEqual(applications);
    expect(client.get).toHaveBeenCalledWith('/applications/tg/pending', {
      headers: { Authorization: 'Bearer tg-token' },
    });
  });

  it('sends approve and trimmed reject decisions to the TG decision API', async () => {
    const client = { patch: vi.fn().mockResolvedValue({
      data: { success: true, data: { application: { applicationId: 'tg-app', status: 'PENDING_HOD' } } },
    }) };
    await decideTgApplication('tg-token', 'tg-app', 'APPROVE', '', client);
    expect(client.patch).toHaveBeenNthCalledWith(1, '/applications/tg-app/tg-decision', { decision: 'APPROVE' }, {
      headers: { Authorization: 'Bearer tg-token' },
    });
    await decideTgApplication('tg-token', 'tg-app', 'REJECT', '  Missing permission letter  ', client);
    expect(client.patch).toHaveBeenNthCalledWith(2, '/applications/tg-app/tg-decision', {
      decision: 'REJECT', rejectionReason: 'Missing permission letter',
    }, { headers: { Authorization: 'Bearer tg-token' } });
  });

  it('requests HOD pending applications and sends HOD decisions using the existing contracts', async () => {
    const applications = [{ applicationId: 'hod-app', status: 'PENDING_HOD' }];
    const client = {
      get: vi.fn().mockResolvedValue({ data: { success: true, data: { applications } } }),
      patch: vi.fn().mockResolvedValue({ data: { success: true, data: { application: { applicationId: 'hod-app', status: 'APPROVED' } } } }),
    };
    await expect(fetchHodPendingApplications('hod-token', client)).resolves.toEqual(applications);
    expect(client.get).toHaveBeenCalledWith('/applications/hod/pending', {
      headers: { Authorization: 'Bearer hod-token' },
    });
    await decideHodApplication('hod-token', 'hod-app', 'APPROVE', '', client);
    expect(client.patch).toHaveBeenNthCalledWith(1, '/applications/hod-app/hod-decision', { decision: 'APPROVE' }, {
      headers: { Authorization: 'Bearer hod-token' },
    });
    await decideHodApplication('hod-token', 'hod-app', 'REJECT', '  Not approved by department  ', client);
    expect(client.patch).toHaveBeenNthCalledWith(2, '/applications/hod-app/hod-decision', {
      decision: 'REJECT', rejectionReason: 'Not approved by department',
    }, { headers: { Authorization: 'Bearer hod-token' } });
  });

  it('requests the student tracking endpoint with the session Bearer token', async () => {
    const applications = [{ applicationId: 'app-1', status: 'DRAFT' }];
    const client = { get: vi.fn().mockResolvedValue({ data: { success: true, data: { applications } } }) };

    await expect(fetchMyApplications('jwt-token', client)).resolves.toEqual(applications);
    expect(client.get).toHaveBeenCalledWith('/applications/my', {
      headers: { Authorization: 'Bearer jwt-token' },
    });
  });

  it('rejects an invalid applications response', async () => {
    const client = { get: vi.fn().mockResolvedValue({ data: { success: true, data: {} } }) };
    await expect(fetchMyApplications('jwt-token', client)).rejects.toThrow('invalid applications response');
  });

  it('posts the exact individual application contract with Bearer authorization', async () => {
    const client = { post: vi.fn().mockResolvedValue({
      data: { success: true, message: 'Application submitted successfully.', data: { _id: 'app-1' } },
    }) };
    const details = {
      eventName: '  Forum  ',
      eventType: ' Talk ',
      organizer: ' College ',
      eventLocation: ' Hall ',
      startDate: '2027-04-12',
      endDate: '2027-04-14',
      purpose: '  Present work ',
      description: '  optional notes  ',
    };

    await expect(createIndividualApplication('jwt-token', details, client)).resolves.toEqual({ _id: 'app-1' });
    expect(client.post).toHaveBeenCalledWith('/applications', {
      applicationType: 'INDIVIDUAL',
      participants: [],
      eventName: 'Forum',
      eventType: 'Talk',
      organizer: 'College',
      eventLocation: 'Hall',
      startDate: '2027-04-12',
      endDate: '2027-04-14',
      purpose: 'Present work',
      description: 'optional notes',
    }, { headers: { Authorization: 'Bearer jwt-token' } });
  });

  it('posts a team application with selected Student IDs and unique participants', async () => {
    const client = { post: vi.fn().mockResolvedValue({
      data: { success: true, data: { applicationId: 'team-app-1', status: 'PENDING_TG' } },
    }) };
    const fields = {
      eventName: '  Forum ', eventType: ' Conference ', organizer: ' College ', eventLocation: ' Hall ',
      startDate: '2027-04-12', endDate: '2027-04-14', purpose: ' Present work ', description: '  Team poster  ',
    };
    await expect(createTeamApplication('jwt-token', fields, ['student-id-1', 'student-id-1', 'student-id-2'], client))
      .resolves.toEqual({ applicationId: 'team-app-1', status: 'PENDING_TG' });
    expect(client.post).toHaveBeenCalledWith('/applications', {
      applicationType: 'TEAM',
      participants: ['student-id-1', 'student-id-2'],
      eventName: 'Forum',
      eventType: 'Conference',
      organizer: 'College',
      eventLocation: 'Hall',
      startDate: '2027-04-12',
      endDate: '2027-04-14',
      purpose: 'Present work',
      description: 'Team poster',
    }, { headers: { Authorization: 'Bearer jwt-token' } });
  });

  it('uses the authenticated student search endpoint with a trimmed, encoded query', async () => {
    const students = [{ studentId: 'student-id-1', name: 'A & B' }];
    const client = { get: vi.fn().mockResolvedValue({ data: { success: true, data: { students } } }) };
    await expect(searchStudents('jwt-token', '  A & B  ', client)).resolves.toEqual(students);
    expect(client.get).toHaveBeenCalledWith('/students/search?q=A%20%26%20B', {
      headers: { Authorization: 'Bearer jwt-token' },
    });
  });

  it('creates, retrieves, updates, and submits drafts through the draft API', async () => {
    const client = {
      post: vi.fn()
        .mockResolvedValueOnce({ data: { success: true, data: { draft: { applicationId: 'draft-1', status: 'DRAFT' } } } })
        .mockResolvedValueOnce({ data: { success: true, data: { application: { applicationId: 'draft-1', status: 'PENDING_TG' } } } }),
      get: vi.fn().mockResolvedValue({ data: { success: true, data: { draft: { applicationId: 'draft-1' } } } }),
      patch: vi.fn().mockResolvedValue({ data: { success: true, data: { draft: { applicationId: 'draft-1' } } } }),
    };
    const draft = { eventName: 'Forum', eventType: '', organizer: '', eventLocation: '', startDate: '', endDate: '', purpose: '', description: '' };
    await expect(createIndividualDraft('jwt', draft, client)).resolves.toEqual({ applicationId: 'draft-1', status: 'DRAFT' });
    expect(client.post).toHaveBeenNthCalledWith(1, '/applications/drafts', draft, { headers: { Authorization: 'Bearer jwt' } });
    await fetchIndividualDraft('jwt', 'draft-1', client);
    expect(client.get).toHaveBeenCalledWith('/applications/drafts/draft-1', { headers: { Authorization: 'Bearer jwt' } });
    await updateIndividualDraft('jwt', 'draft-1', draft, client);
    expect(client.patch).toHaveBeenCalledWith('/applications/drafts/draft-1', draft, { headers: { Authorization: 'Bearer jwt' } });
    await expect(submitIndividualDraft('jwt', 'draft-1', client)).resolves.toEqual({ applicationId: 'draft-1', status: 'PENDING_TG' });
    expect(client.post).toHaveBeenNthCalledWith(2, '/applications/drafts/draft-1/submit', {}, { headers: { Authorization: 'Bearer jwt' } });
  });
});
