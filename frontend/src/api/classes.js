import client from './client.js';

export const listClasses = () => client.get('/classes').then((r) => r.data.classes);
export const getClass = (classId) => client.get(`/classes/${classId}`).then((r) => r.data.class);
