import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceBetween, formatDistance } from '../src/utils/format.ts';

test('distancia desde la ubicación del usuario', () => {
  const plaza = { latitude: -18.0146, longitude: -70.2536 };
  assert.equal(distanceBetween(plaza, plaza), 0);
  // ~0.01° de latitud ≈ 1.11 km
  const north = { latitude: plaza.latitude + 0.01, longitude: plaza.longitude };
  assert.ok(Math.abs(distanceBetween(plaza, north) - 1112) < 5);
  assert.equal(formatDistance(105.4), 'a 105 m');
  assert.equal(formatDistance(2440), 'a 2.4 km');
});
