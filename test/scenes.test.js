import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startIntegration } from './helpers/fake-somweb.js';
import { TEXTS } from '../src/i18n.js';

test('operate_door opens a closed door and returns the outputs', async () => {
  const { gladys, box, devices } = await startIntegration();
  const ack = await gladys.fake.sceneAction('operate_door', {
    device: devices[0].external_id,
    command: 'open',
  });
  assert.deepEqual(ack, {
    success: true,
    data: { outputs: { command_sent: true, previous_state: 'closed' } },
  });
  assert.equal(box.state.door(1).open, true);
  await gladys.disconnect();
});

test('operate_door does nothing when the door is already in place, toggle always moves', async () => {
  const { gladys, box, devices } = await startIntegration();
  const close = await gladys.fake.sceneAction('operate_door', {
    device: devices[0].external_id,
    command: 'close',
  });
  assert.deepEqual(close.data.outputs, { command_sent: false, previous_state: 'closed' });
  const toggle = await gladys.fake.sceneAction('operate_door', {
    device: devices[1].external_id,
    command: 'toggle',
  });
  assert.deepEqual(toggle.data.outputs, { command_sent: true, previous_state: 'open' });
  assert.equal(box.state.door(2).open, false);
  // No trigger fired by the action itself: the next read reports the move.
  assert.deepEqual(gladys.fake.sceneEvents, []);
  await gladys.disconnect();
});

test('operate_door fails on an unknown door', async () => {
  const { gladys } = await startIntegration();
  const ack = await gladys.fake.sceneAction('operate_door', {
    device: 'ext:test-integration:door:ffff-9',
    command: 'open',
  });
  assert.equal(ack.success, false);
  assert.equal(ack.error, TEXTS.unknownDoor.en);
  await gladys.disconnect();
});

test('get_door_state reads the live state', async () => {
  const { gladys, box, devices } = await startIntegration();
  box.state.door(1).open = true;
  const ack = await gladys.fake.sceneAction('get_door_state', { device: devices[0].external_id });
  assert.deepEqual(ack.data.outputs, { state: 'open', is_open: true });
  // The read is also a state change seen by Gladys.
  assert.equal(gladys.fake.sceneEvents.at(-1).data.state, 'open');
  await gladys.disconnect();
});
