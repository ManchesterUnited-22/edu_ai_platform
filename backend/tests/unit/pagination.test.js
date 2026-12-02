import { parsePagination } from '../../src/utils/pagination.js';

describe('parsePagination', () => {
  test('uses the default page and size for existing clients', () => {
    expect(parsePagination()).toEqual({ page: 1, pageSize: 100, skip: 0, take: 100 });
  });

  test('calculates offsets and clamps page size to the configured maximum', () => {
    expect(parsePagination({ page: '3', pageSize: '999' })).toEqual({
      page: 3,
      pageSize: 200,
      skip: 400,
      take: 200,
    });
  });

  test('falls back for invalid values and supports route-specific defaults', () => {
    expect(parsePagination({ page: 'nope', pageSize: '0' }, { defaultSize: 200, maxSize: 500 }))
      .toEqual({ page: 1, pageSize: 200, skip: 0, take: 200 });
  });
});
