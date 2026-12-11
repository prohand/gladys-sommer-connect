import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { COVER_STATE, commandFromValue, doorStates, doorIds } from '../src/devices/garageDoor.js';

const UDI = '0a1b2c3d4e5f';
const snapshot = {
  udi: UDI,
  doors: [
    { id: 1, name: 'Garage' },
    { id: 2, name: '' },
  ],
};

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does (external_id
  // prefix, known category/type, should_poll a boolean, feature columns).
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, snapshot));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.equal(gladys.fake.discoveredDevices[1].name, 'SOMMER 2', 'an unnamed door gets a name');
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores these columns NOT NULL, without a default: a missing one
  // fails only when the user clicks "Add" (HTTP 422).
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, snapshot)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('a door is a cover control plus an opening sensor', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, snapshot);
  assert.deepEqual(
    device.features.map((f) => [f.category, f.type, f.read_only]),
    [
      [DEVICE_FEATURE_CATEGORIES.SHUTTER, DEVICE_FEATURE_TYPES.SHUTTER.STATE, false],
      [DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR, DEVICE_FEATURE_TYPES.SENSOR.BINARY, true],
    ],
  );
  assert.equal(device.should_poll, false, 'read by the integration timer');
});

test('external ids come from the box UDI and the door number, never from the name', () => {
  const gladys = createFakeGladys();
  const renamed = buildDiscoveredDevices(gladys, {
    udi: UDI,
    doors: [{ id: 1, name: 'Renamed' }],
  });
  assert.equal(renamed[0].external_id, buildDiscoveredDevices(gladys, snapshot)[0].external_id);
  assert.equal(renamed[0].external_id, `ext:test-integration:door:${UDI}-1`);
  assert.deepEqual(buildDiscoveredDevices(gladys, { udi: null, doors: snapshot.doors }), []);
});

test('door states map to the cover and opening sensor values', () => {
  const gladys = createFakeGladys();
  const ids = doorIds(gladys, UDI, 1);
  assert.deepEqual(doorStates(gladys, UDI, 1, 'open'), [
    { device_feature_external_id: ids.feature('state'), state: COVER_STATE.OPEN },
    { device_feature_external_id: ids.feature('opening'), state: 0 },
  ]);
  assert.deepEqual(doorStates(gladys, UDI, 1, 'closed'), [
    { device_feature_external_id: ids.feature('state'), state: COVER_STATE.CLOSE },
    { device_feature_external_id: ids.feature('opening'), state: 1 },
  ]);
  assert.deepEqual(doorStates(gladys, UDI, 1, 'unknown'), []);
});

test('Gladys cover commands map to door commands', () => {
  assert.equal(commandFromValue(1), 'open');
  assert.equal(commandFromValue(-1), 'close');
  assert.equal(commandFromValue(0), 'stop');
  assert.equal(commandFromValue(5), null);
});
