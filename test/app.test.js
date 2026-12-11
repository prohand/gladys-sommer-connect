// The integration end to end: the SDK's fake Gladys on one side, a fake
// SOMweb box on the other (test/helpers/fake-somweb.js), no network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { FAST_POLL_MS, FAST_POLL_WINDOW_MS } from '../src/hub.js';
import { COVER_STATE, OPENING_SENSOR_VALUE } from '../src/devices/garageDoor.js';
import { TEXTS } from '../src/i18n.js';
import {
  CONFIG,
  UDI,
  createClock,
  createFakeSomweb,
  startIntegration,
} from './helpers/fake-somweb.js';

const feature = (device, key) => device.features.find((f) => f.external_id.endsWith(`:${key}`));

test('on connection, the doors are published with their states and the transport', async () => {
  const { gladys, devices } = await startIntegration();
  assert.deepEqual(
    devices.map((d) => d.name),
    ['Garage', 'Portail & allée'],
  );
  assert.equal(devices[0].external_id, `ext:test-integration:door:${UDI}-1`);
  const [garage, gate] = devices;
  assert.equal(gladys.fake.lastState(feature(garage, 'state').external_id), COVER_STATE.CLOSE);
  assert.equal(
    gladys.fake.lastState(feature(garage, 'opening').external_id),
    OPENING_SENSOR_VALUE.CLOSED,
  );
  assert.equal(gladys.fake.lastState(feature(gate, 'state').external_id), COVER_STATE.OPEN);
  assert.equal(
    gladys.fake.lastState(feature(gate, 'opening').external_id),
    OPENING_SENSOR_VALUE.OPEN,
  );
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.deepEqual(
    gladys.fake.transports.map((t) => t.transport),
    [DEVICE_TRANSPORTS.LOCAL, DEVICE_TRANSPORTS.LOCAL],
  );
  // No door moved yet: no scene event.
  assert.deepEqual(gladys.fake.sceneEvents, []);
  await gladys.disconnect();
});

test('opening from Gladys starts the door, and the next reads publish the move', async () => {
  const { gladys, box, clock, hub, devices } = await startIntegration();
  const [garage] = devices;
  const ack = await gladys.fake.setValue(garage, feature(garage, 'state'), COVER_STATE.OPEN);
  assert.deepEqual(ack, { success: true });
  assert.equal(box.state.door(1).open, true);

  // Fast reads follow the move, then the regular interval takes over.
  clock.advance(FAST_POLL_MS);
  assert.equal(await hub.tick(), true);
  assert.equal(gladys.fake.lastState(feature(garage, 'state').external_id), COVER_STATE.OPEN);
  assert.equal(
    gladys.fake.lastState(feature(garage, 'opening').external_id),
    OPENING_SENSOR_VALUE.OPEN,
  );
  assert.deepEqual(gladys.fake.sceneEvents, [
    {
      key: 'door_state_changed',
      data: { device: garage.external_id, state: 'open', door_name: 'Garage' },
    },
  ]);
  clock.advance(FAST_POLL_WINDOW_MS);
  assert.equal(await hub.tick(), true);
  clock.advance(FAST_POLL_MS);
  assert.equal(await hub.tick(), false, 'back to the 30 s interval');
  await gladys.disconnect();
});

test('open on an open door and close on a closed door send nothing', async () => {
  const { gladys, box, devices } = await startIntegration();
  const [garage, gate] = devices;
  await gladys.fake.setValue(garage, feature(garage, 'state'), COVER_STATE.CLOSE);
  await gladys.fake.setValue(gate, feature(gate, 'state'), COVER_STATE.OPEN);
  assert.equal(box.state.door(1).open, false);
  assert.equal(box.state.door(2).open, true);
  assert.ok(!box.state.requests.some((r) => r.path === '/isg/opendoor.php'));
  await gladys.disconnect();
});

test('stop and read-only features are refused', async () => {
  const { gladys, devices } = await startIntegration();
  const [garage] = devices;
  const stop = await gladys.fake.setValue(garage, feature(garage, 'state'), COVER_STATE.STOP);
  assert.equal(stop.success, false);
  assert.equal(stop.error, TEXTS.stopUnsupported.en);
  const sensor = await gladys.fake.setValue(garage, feature(garage, 'opening'), 1);
  assert.equal(sensor.success, false);
  await gladys.disconnect();
});

test('a door moved by a remote is detected on the next regular read', async () => {
  const { gladys, box, clock, hub, devices } = await startIntegration();
  box.state.door(2).open = false;
  clock.advance(10 * 1000);
  assert.equal(await hub.tick(), false, 'not due before the interval');
  clock.advance(20 * 1000);
  assert.equal(await hub.tick(), true);
  assert.deepEqual(gladys.fake.sceneEvents.at(-1), {
    key: 'door_state_changed',
    data: { device: devices[1].external_id, state: 'closed', door_name: 'Portail & allée' },
  });
  assert.ok(gladys.fake.widgetRefreshes.length >= 2, 'the widget is nudged');
  await gladys.disconnect();
});

test('an expired session is renewed without the user noticing', async () => {
  const { gladys, box, hub } = await startIntegration();
  box.state.expireSessions();
  box.state.door(1).open = true;
  const snapshot = await hub.refresh();
  assert.equal(snapshot.connected, true);
  assert.equal(snapshot.doors[0].state, 'open');
  assert.deepEqual(gladys.fake.connectionStatuses, [{ connected: true }]);
  await gladys.disconnect();
});

test('the connection lost and restored are reported, and fire the trigger', async () => {
  const { gladys, box, hub, devices } = await startIntegration({
    config: { ...CONFIG, local_url: '' },
  });
  box.state.down.add(`${UDI}.somweb.world`);
  const down = await hub.refresh();
  assert.equal(down.connected, false);
  assert.ok(down.doors.every((d) => d.state === 'unknown'));
  assert.deepEqual(gladys.fake.connectionStatus, { connected: false, message: TEXTS.unreachable });
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.UNREACHABLE);
  assert.deepEqual(gladys.fake.sceneEvents.at(-1), {
    key: 'connection_changed',
    data: { status: 'lost', message: TEXTS.unreachable.en },
  });

  // The door moved while the box was unreachable: detected once it is back.
  box.state.door(1).open = true;
  box.state.down.clear();
  const up = await hub.refresh();
  assert.equal(up.connected, true);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.deepEqual(
    gladys.fake.sceneEvents.slice(-2).map((e) => [e.key, e.data.status ?? e.data.state]),
    [
      ['connection_changed', 'restored'],
      ['door_state_changed', 'open'],
    ],
  );
  assert.equal(gladys.fake.transports.at(-1).device_external_id, devices[1].external_id);
  await gladys.disconnect();
});

test('the local box unreachable: the cloud takes over, flagged as degraded', async () => {
  const box = createFakeSomweb();
  box.state.down.add('192.168.1.20');
  const { gladys } = await startIntegration({ box });
  const last = gladys.fake.transports.at(-1);
  assert.equal(last.transport, DEVICE_TRANSPORTS.CLOUD);
  assert.equal(last.degraded, true);
  assert.deepEqual(last.message, TEXTS.localFallback);
  await gladys.disconnect();
});

test('with "prefer local" off, the cloud is used first', async () => {
  const { gladys, box } = await startIntegration({
    config: { ...CONFIG, GLADYS_PREFER_LOCAL: false },
  });
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.CLOUD);
  assert.equal(gladys.fake.transports.at(-1).degraded, undefined);
  assert.ok(box.state.requests.every((r) => r.host === `${UDI}.somweb.world`));
  await gladys.disconnect();
});

test('a local-only setup reads the UDI from the box for the external ids', async () => {
  const { gladys, devices } = await startIntegration({ config: { ...CONFIG, udi: '' } });
  assert.equal(devices[0].external_id, `ext:test-integration:door:${UDI}-1`);
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.LOCAL);
  await gladys.disconnect();
});

test('wrong credentials are shown in the Configuration screen, without retrying the other route', async () => {
  const { gladys, box, devices } = await startIntegration({
    config: { ...CONFIG, password: 'wrong' },
  });
  assert.deepEqual(devices, []);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: false, message: TEXTS.authFailed });
  assert.equal(box.state.requests.filter((r) => r.method === 'POST').length, 1);
  await gladys.disconnect();
});

test('an empty configuration asks the user to fill it', async () => {
  const { gladys, box } = await startIntegration({ config: {} });
  assert.deepEqual(gladys.fake.connectionStatus, {
    connected: false,
    message: TEXTS.notConfigured,
  });
  assert.equal(box.state.requests.length, 0);
  await gladys.disconnect();
});

test('saving the configuration logs in again and publishes the doors', async () => {
  const { gladys } = await startIntegration({ config: {} });
  await gladys.fake.configUpdated(CONFIG);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  await gladys.disconnect();
});

test('a scan request re-reads the doors of the box', async () => {
  const { gladys, box } = await startIntegration();
  box.state.doors.push({ id: 3, name: 'Carport', open: false });
  await gladys.fake.scanRequest();
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.name),
    ['Garage', 'Portail & allée', 'Carport'],
  );
  await gladys.disconnect();
});

test('a device created in Gladys gets its states right away', async () => {
  const { gladys, devices } = await startIntegration();
  const before = gladys.fake.states.length;
  await gladys.fake.deviceCreated(devices[0]);
  const published = gladys.fake.states.slice(before).map((s) => s.device_feature_external_id);
  assert.ok(published.includes(feature(devices[0], 'state').external_id));
  await gladys.disconnect();
});

test('the test_connection action reports the route and the doors found', async () => {
  const { gladys } = await startIntegration();
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, true);
  assert.equal(
    ack.data.message.fr,
    'Connecté via réseau local : 2 porte(s) trouvée(s) (Garage, Portail & allée).',
  );
  assert.ok(ack.data.message.de && ack.data.message.es);

  await gladys.fake.configUpdated({ ...CONFIG, password: 'wrong' });
  const failed = await gladys.fake.action('test_connection');
  assert.deepEqual(failed.data.message, TEXTS.authFailed);
  await gladys.disconnect();
});

test('the timer is stopped on shutdown', async () => {
  const box = createFakeSomweb();
  const clock = createClock();
  const { createFakeGladys } = await import('@gladysassistant/integration-sdk/testing');
  const { createApp } = await import('../src/app.js');
  const gladys = createFakeGladys({ config: CONFIG });
  const app = createApp(gladys, { fetch: box.fetch, now: clock.now });
  gladys.handleShutdown(() => app.stop());
  await gladys.connect();
  await gladys.fake.shutdown();
  assert.equal(gladys.connected, false);
});

// Wrap the fake box's fetch to inject a failure on the door command.
function interceptToggle(box, onToggle) {
  const realFetch = box.fetch;
  return {
    state: box.state,
    fetch: async (url, init) =>
      String(url).includes('/isg/opendoor.php')
        ? onToggle(() => realFetch(url, init))
        : realFetch(url, init),
  };
}

test('a command lost on the network is not sent twice (it would reverse the door)', async () => {
  const box = createFakeSomweb();
  let toggles = 0;
  // The box starts the door but its answer never comes back.
  const flaky = interceptToggle(box, async (send) => {
    toggles += 1;
    await send();
    throw new TypeError('fetch failed');
  });
  const { gladys, hub, devices } = await startIntegration({ box: flaky });
  await assert.rejects(hub.operate(devices[0].external_id, 'open'));
  assert.equal(toggles, 1);
  assert.equal(box.state.door(1).open, true);
  await gladys.disconnect();
});

test('a command refused for an expired session is sent again after a new login', async () => {
  const box = createFakeSomweb();
  let expired = false;
  // The session expires between the status read and the command.
  const expiring = interceptToggle(box, (send) => {
    if (!expired) {
      expired = true;
      box.state.expireSessions();
    }
    return send();
  });
  const { gladys, hub, devices } = await startIntegration({ box: expiring });
  const result = await hub.operate(devices[0].external_id, 'open');
  assert.equal(result.sent, true);
  assert.equal(box.state.door(1).open, true);
  await gladys.disconnect();
});
