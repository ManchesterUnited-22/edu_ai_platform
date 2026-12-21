import client from './client.js';

export const askQuestion = (classId, question, topicId) =>
  client
    .post(`/classes/${classId}/qa`, topicId ? { question, topicId } : { question })
    .then((r) => r.data);

export const getHistory = (classId) =>
  client.get(`/classes/${classId}/qa/history`).then((r) => r.data.history);