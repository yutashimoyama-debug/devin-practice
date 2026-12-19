import { isIsoDate, isPriority } from '../src/validation';

describe('isIsoDate', () => {
  it.each(['2026-12-31', '2024-02-29', '2000-01-01'])('accepts %s', (v) => {
    expect(isIsoDate(v)).toBe(true);
  });

  it.each(['2026-02-30', '2025-02-29', '2026-13-01', '2026/12/31', '2026-1-1', '2026-12-31T00:00:00Z', '', 20261231, null])(
    'rejects %p',
    (v) => {
      expect(isIsoDate(v)).toBe(false);
    },
  );
});

describe('isPriority', () => {
  it('accepts low, medium and high only', () => {
    expect(['low', 'medium', 'high'].every(isPriority)).toBe(true);
    expect(isPriority('urgent')).toBe(false);
    expect(isPriority('HIGH')).toBe(false);
    expect(isPriority(undefined)).toBe(false);
  });
});
