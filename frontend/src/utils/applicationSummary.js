export const getApplicationSummary = (applications) => ({
  total: applications.length,
  pending: applications.filter(({ status }) => status === 'PENDING_TG' || status === 'PENDING_HOD').length,
  approved: applications.filter(({ status }) => status === 'APPROVED').length,
  rejected: applications.filter(({ status }) => status === 'REJECTED').length,
  drafts: applications.filter(({ status }) => status === 'DRAFT').length,
});

export const getRecentApplications = (applications, limit = 5) => [...applications]
  .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
  .slice(0, limit);
