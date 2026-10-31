import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTripDays, travelStyles } from '../src/tripPlan.js';

test('inclusive days distribute suggestions without duplicates across calendar years', () => {
  const places = Array.from({ length: 5 }, (_, i) => ({ title: String(i) }));
  const days = buildTripDays('2025-12-31', 3, places);
  assert.deepEqual(days.map(d => d.date), ['2025-12-31', '2026-01-01', '2026-01-02']);
  assert.deepEqual(days.flatMap(d => d.places), places);
  assert.ok(days.every(d => d.places.length <= 3));
  assert.deepEqual(buildTripDays('2025-12-31', 31, places), []);
  assert.ok(travelStyles.length > 4);
});
