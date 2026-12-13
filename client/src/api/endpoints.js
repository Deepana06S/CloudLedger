import { http } from './http.js';

export const authApi = {
  me: (signal) => http.get('/auth/me', { signal }).then((r) => r.data),
  login: (payload) => http.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => http.post('/auth/register', payload).then((r) => r.data),
  logout: () => http.post('/auth/logout').then((r) => r.data),
  updateProfile: (payload) => http.patch('/auth/me', payload).then((r) => r.data)
};

export const workspaceApi = {
  get: (signal) => http.get('/workspace', { signal }).then((r) => r.data),
  update: (payload) => http.patch('/workspace', payload).then((r) => r.data),
  listMembers: (signal) => http.get('/workspace/members', { signal }).then((r) => r.data),
  addMember: (payload) => http.post('/workspace/members', payload).then((r) => r.data),
  updateMemberRole: (id, payload) =>
    http.patch(`/workspace/members/${id}`, payload).then((r) => r.data),
  removeMember: (id) => http.delete(`/workspace/members/${id}`).then((r) => r.data)
};

export const dashboardApi = {
  get: (params, signal) => http.get('/dashboard', { params, signal }).then((r) => r.data)
};

export const costsApi = {
  list: (params, signal) => http.get('/costs', { params, signal }).then((r) => r.data),
  analytics: (params, signal) => http.get('/costs/analytics', { params, signal }).then((r) => r.data)
};

export const importsApi = {
  preview: (formData) =>
    http
      .post('/imports/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      .then((r) => r.data),
  commit: (formData) =>
    http
      .post('/imports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      .then((r) => r.data),
  list: (params, signal) => http.get('/imports', { params, signal }).then((r) => r.data),
  get: (id, signal) => http.get(`/imports/${id}`, { signal }).then((r) => r.data),
  remove: (id) => http.delete(`/imports/${id}`).then((r) => r.data)
};

export const budgetsApi = {
  list: (signal) => http.get('/budgets', { signal }).then((r) => r.data),
  get: (id, signal) => http.get(`/budgets/${id}`, { signal }).then((r) => r.data),
  create: (payload) => http.post('/budgets', payload).then((r) => r.data),
  update: (id, payload) => http.patch(`/budgets/${id}`, payload).then((r) => r.data),
  remove: (id) => http.delete(`/budgets/${id}`).then((r) => r.data)
};

export const alertsApi = {
  list: (params, signal) => http.get('/alerts', { params, signal }).then((r) => r.data),
  acknowledge: (id) => http.post(`/alerts/${id}/acknowledge`).then((r) => r.data),
  resolve: (id) => http.post(`/alerts/${id}/resolve`).then((r) => r.data),
  evaluate: () => http.post('/alerts/evaluate').then((r) => r.data)
};
