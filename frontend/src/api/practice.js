import client from './client.js';

export const createPractice = (classId, body) =>
  client.post(`/classes/${classId}/practice`, body).then((r) => r.data);
export const listPractice = (classId) =>
  client.get(`/classes/${classId}/practice`).then((r) => r.data);
export const getPractice = (practiceId) =>
  client.get(`/practice/${practiceId}`).then((r) => r.data);
export const submitPractice = (practiceId, answers) =>
  client.post(`/practice/${practiceId}/submit`, { answers }).then((r) => r.data);