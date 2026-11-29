import { describe, expect, it, vi } from 'vitest';
import { fetchMyApplications } from '../src/services/applications.js';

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
});
