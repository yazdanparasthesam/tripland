import test from 'node:test';
import assert from 'node:assert/strict';
import { toISODate, fromISODate, tripDays, formatTripDate } from '../src/dates.js';

// Dates are calendar days inclusive; arithmetic must not depend on DST.
test('counts same-day, long, cross-year and daylight-saving trips', () => {
  assert.equal(tripDays('2026-03-20', '2026-03-20'), 1);
  assert.equal(tripDays('2026-03-20', '2026-04-20'), 32);
  assert.equal(tripDays('2026-12-31', '2027-01-02'), 3);
  assert.equal(tripDays('2026-03-28', '2026-03-30'), 3);
});

test('rejects invalid, missing and reversed dates', () => {
  assert.equal(tripDays('', '2026-01-01'), null);
  assert.equal(tripDays('2026-02-30', '2026-03-01'), null);
  assert.equal(tripDays('2026-04-01', '2026-03-31'), null);
});

test('preserves local date and formats using the Persian calendar', () => {
  assert.equal(toISODate(fromISODate('2026-03-21')), '2026-03-21');
  assert.match(formatTripDate('2026-03-21'), /۱۴۰۵/);
});
