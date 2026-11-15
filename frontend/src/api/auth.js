import client from './client.js';

export const login = (email, password, trustedDeviceToken) =>
  client.post('/auth/login', { email, password, trustedDeviceToken }).then((response) => response.data);

export const register = (body) => client.post('/auth/register', body).then((response) => response.data);

export const me = () => client.get('/auth/me').then((response) => response.data.user);

export const setupMfa = (mfaToken) => client.post('/auth/mfa/setup', { mfaToken }).then((response) => response.data);

export const confirmMfaSetup = (mfaToken, code) =>
  client.post('/auth/mfa/confirm', { mfaToken, code }).then((response) => response.data);

export const verifyMfa = (mfaToken, code) =>
  client.post('/auth/mfa/verify', { mfaToken, code }).then((response) => response.data);

export const verifyEmailLogin = (challengeToken, code, rememberDevice = true) =>
  client.post('/auth/login/verify-email', { challengeToken, code, rememberDevice }).then((response) => response.data);

export const getTeacherVerification = () =>
  client.get('/teacher-verification').then((response) => response.data.verification);

export const createTeacherVerification = (track) =>
  client.post('/teacher-verification', { track }).then((response) => response.data.verification);

export const uploadTeacherVerificationDocument = (verificationId, kind, file, consent = false) => {
  const form = new FormData();
  form.append('kind', kind);
  form.append('consent', String(consent));
  form.append('file', file);
  return client.post(`/teacher-verification/${verificationId}/documents`, form)
    .then((response) => response.data.document);
};

export const submitTeacherVerification = (verificationId) =>
  client.post(`/teacher-verification/${verificationId}/submit`).then((response) => response.data.verification);