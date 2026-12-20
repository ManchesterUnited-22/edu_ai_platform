import client from './client.js';

export const getLearningMap = (classId) =>
  client.get(`/classes/${classId}/learning-map`).then((r) => r.data);

export const getReviewDue = (classId) =>
  client.get(`/classes/${classId}/review-due`).then((r) => r.data.due);