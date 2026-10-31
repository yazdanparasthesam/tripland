import test from 'node:test';
import assert from 'node:assert/strict';
import polyline from '@mapbox/polyline';
import { routePoints, routeSamples, rankRestaurants } from '../src/routeRestaurants.js';
import { travelStyles } from '../src/tripPlan.js';

test('samples the actual route and ranks only nearby unique restaurants', () => {
  const path = [[35, 51], [35, 52], [35, 53]];
  const points = routePoints({polylines: [polyline.encode(path)]});
  const samples = routeSamples(points);
  assert.equal(samples.length, 4);
  assert.ok(Math.abs(samples[2][1] - 52) < 0.01);
  const destination = [{title:'مقصد', lat:35, lng:53}];
  const along = [{title:'دوم', lat:35.01, lng:52.5}, {title:'اول', lat:35.01, lng:51.5}, {title:'دوم', lat:35.01, lng:52.5}, {title:'خیلی دور', lat:36, lng:52}];
  const result = rankRestaurants(destination, along, points, [35,53]);
  assert.deepEqual(result.along.map(item => item.title), ['اول', 'دوم']);
  assert.equal(result.destination[0].title, 'مقصد');
  assert.ok(travelStyles.includes('شکم‌چرانی'));
  assert.deepEqual(routeSamples([]), []);
});
