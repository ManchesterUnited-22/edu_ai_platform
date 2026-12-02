import { resetSecurityThrottle, shouldRecord } from '../../src/utils/securityThrottle.js';

beforeEach(resetSecurityThrottle);

test('records once per window and allows recording again after expiry', () => {
  expect(shouldRecord('k', 0, 1000)).toBe(true);
  expect(shouldRecord('k', 500, 1000)).toBe(false);
  expect(shouldRecord('k', 1500, 1000)).toBe(true);
});

test('keeps different keys independent', () => {
  expect(shouldRecord('a', 0)).toBe(true);
  expect(shouldRecord('b', 0)).toBe(true);
});

test('evicts the oldest key when the key cap is exceeded', () => {
  for (let i = 0; i < 5000; i += 1) {
    expect(shouldRecord(`key-${i}`, 0)).toBe(true);
  }

  expect(shouldRecord('key-5000', 0)).toBe(true);
  expect(shouldRecord('key-0', 0)).toBe(true);
});
