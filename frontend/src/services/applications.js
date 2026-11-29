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

export const fetchTgPendingApplications = async (token, client = api) => {
  const response = await client.get('/applications/tg/pending', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const applications = response.data?.data?.applications;
  if (!response.data?.success || !Array.isArray(applications)) {
    throw new Error('The server returned an invalid pending applications response.');
  }
  return applications;
};

export const decideTgApplication = async (token, applicationId, decision, rejectionReason, client = api) => {
  const body = decision === 'REJECT'
    ? { decision, rejectionReason: rejectionReason.trim() }
    : { decision };
  const response = await client.patch(`/applications/${applicationId}/tg-decision`, body, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const application = response.data?.data?.application;
  if (!response.data?.success || !application) {
    throw new Error('The server returned an invalid application decision response.');
  }
  return application;
};

export const fetchHodPendingApplications = async (token, client = api) => {
  const response = await client.get('/applications/hod/pending', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const applications = response.data?.data?.applications;
  if (!response.data?.success || !Array.isArray(applications)) {
    throw new Error('The server returned an invalid pending applications response.');
  }
  return applications;
};

export const decideHodApplication = async (token, applicationId, decision, rejectionReason, client = api) => {
  const body = decision === 'REJECT'
    ? { decision, rejectionReason: rejectionReason.trim() }
    : { decision };
  const response = await client.patch(`/applications/${applicationId}/hod-decision`, body, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const application = response.data?.data?.application;
  if (!response.data?.success || !application) {
    throw new Error('The server returned an invalid application decision response.');
  }
  return application;
};

export const fetchSubjectTeacherNotifications = async (token, client = api) => {
  const response = await client.get('/subject-teacher/notifications', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const notifications = response.data?.data?.notifications;
  if (!response.data?.success || !Array.isArray(notifications)) {
    throw new Error('The server returned an invalid notification response.');
  }
  return notifications;
};

export const fetchSubjectTeacherApplication = async (token, applicationId, client = api) => {
  const response = await client.get(`/subject-teacher/applications/${applicationId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const details = response.data?.data;
  if (!response.data?.success || !details?.application || !details?.notification) {
    throw new Error('The server returned an invalid application details response.');
  }
  return details;
};

export const markAttendanceConsidered = async (token, applicationId, client = api) => {
  const response = await client.patch(`/subject-teacher/applications/${applicationId}/attendance-considered`, {}, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = response.data?.data;
  if (!response.data?.success || !result?.attendanceConsidered) {
    throw new Error('The server returned an invalid attendance response.');
  }
  return result;
};

export const createIndividualApplication = async (token, applicationData, client = api) => {
  const payload = {
    applicationType: 'INDIVIDUAL',
    participants: [],
    eventName: applicationData.eventName.trim(),
    eventType: applicationData.eventType.trim(),
    organizer: applicationData.organizer.trim(),
    eventLocation: applicationData.eventLocation.trim(),
    startDate: applicationData.startDate,
    endDate: applicationData.endDate,
    purpose: applicationData.purpose.trim(),
    ...(applicationData.description.trim() ? { description: applicationData.description.trim() } : {}),
  };
  const response = await client.post('/applications', payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.data?.success || !response.data?.data) {
    throw new Error('The server returned an invalid application response.');
  }
  return response.data.data;
};

export const createTeamApplication = async (token, applicationData, participantIds, client = api) => {
  const payload = {
    applicationType: 'TEAM',
    participants: [...new Set(participantIds)],
    eventName: applicationData.eventName.trim(),
    eventType: applicationData.eventType.trim(),
    organizer: applicationData.organizer.trim(),
    eventLocation: applicationData.eventLocation.trim(),
    startDate: applicationData.startDate,
    endDate: applicationData.endDate,
    purpose: applicationData.purpose.trim(),
    ...(applicationData.description.trim() ? { description: applicationData.description.trim() } : {}),
  };
  const response = await client.post('/applications', payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.data?.success || !response.data?.data) {
    throw new Error('The server returned an invalid application response.');
  }
  return response.data.data;
};

export const searchStudents = async (token, query, client = api) => {
  const response = await client.get(`/students/search?q=${encodeURIComponent(query.trim())}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const students = response.data?.data?.students;
  if (!response.data?.success || !Array.isArray(students)) {
    throw new Error('The server returned an invalid student search response.');
  }
  return students;
};

const draftPayload = (applicationData) => ({
  eventName: applicationData.eventName,
  eventType: applicationData.eventType,
  organizer: applicationData.organizer,
  eventLocation: applicationData.eventLocation,
  startDate: applicationData.startDate,
  endDate: applicationData.endDate,
  purpose: applicationData.purpose,
  description: applicationData.description,
});

const draftFromResponse = (response) => {
  const draft = response.data?.data?.draft;
  if (!response.data?.success || !draft) throw new Error('The server returned an invalid draft response.');
  return draft;
};

export const createIndividualDraft = async (token, applicationData, client = api) => draftFromResponse(
  await client.post('/applications/drafts', draftPayload(applicationData), {
    headers: { Authorization: `Bearer ${token}` },
  }),
);

export const updateIndividualDraft = async (token, applicationId, applicationData, client = api) => draftFromResponse(
  await client.patch(`/applications/drafts/${applicationId}`, draftPayload(applicationData), {
    headers: { Authorization: `Bearer ${token}` },
  }),
);

export const fetchIndividualDraft = async (token, applicationId, client = api) => draftFromResponse(
  await client.get(`/applications/drafts/${applicationId}`, {
    headers: { Authorization: `Bearer ${token}` },
  }),
);

export const submitIndividualDraft = async (token, applicationId, client = api) => {
  const response = await client.post(`/applications/drafts/${applicationId}/submit`, {}, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.data?.success || !response.data?.data?.application) {
    throw new Error('The server returned an invalid application response.');
  }
  return response.data.data.application;
};
