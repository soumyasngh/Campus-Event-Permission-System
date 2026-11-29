import { describe, expect, it, vi } from 'vitest';
import {
  createIndividualApplication,
  createIndividualDraft,
  fetchIndividualDraft,
  fetchMyApplications,
  submitIndividualDraft,
  updateIndividualDraft,
} from '../src/services/applications.js';

describe('student application API service', () => {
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
