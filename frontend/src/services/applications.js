import api from './api.js';

export const fetchMyApplications = async (token, client = api) => {
  const response = await client.get('/applications/my', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const applications = response.data?.data?.applications;
  if (!response.data?.success || !Array.isArray(applications)) {
    throw new Error('The server returned an invalid applications response.');
  }
  return applications;
};
