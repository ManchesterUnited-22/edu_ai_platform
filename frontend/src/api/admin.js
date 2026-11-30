import client from './client.js';

export const listTeachers = () =>
  client.get('/admin/teacher-approvals').then((r) => r.data.teachers);

export const reviewTeacher = (userId, action) =>
  client.patch(`/admin/teacher-approvals/${userId}`, { action }).then((r) => r.data);

export const listSecurityEvents = () =>
  client.get('/admin/security-events').then((r) => r.data.events);