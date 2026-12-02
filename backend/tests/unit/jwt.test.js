import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.js';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt.js';

describe('access tokens', () => {
  test('signs HS256 tokens with the token version', () => {
    const token = signAccessToken({
      id: 'user-1',
      email: 'user@example.com',
      role: 'student',
      tokenVersion: 3,
    });
    const decoded = jwt.decode(token, { complete: true });

    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload).toMatchObject({ sub: 'user-1', tv: 3 });
    expect(verifyAccessToken(token)).toMatchObject({ sub: 'user-1', tv: 3 });
  });

  test('uses version zero for tokens issued for older user records', () => {
    const token = signAccessToken({
      id: 'legacy-user',
      email: 'legacy@example.com',
      role: 'student',
    });

    expect(verifyAccessToken(token).tv).toBe(0);
  });

  test('rejects tokens signed with a different algorithm', () => {
    const token = jwt.sign({ sub: 'user-1' }, env.JWT_SECRET, { algorithm: 'HS384' });

    expect(() => verifyAccessToken(token)).toThrow();
  });
});
