import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { startIntegration, CONFIG, UDI } from './helpers/fake-somweb.js';
import { buildContent, WIDGET_KEY } from '../src/widgets.js';
import { TEXTS } from '../src/i18n.js';

const byType = (content, type) => content.components.filter((c) => c.type === type);

test('the widget lists every door, the open count and the connection', async () => {
  const { gladys } = await startIntegration();
  const ack = await gladys.fake.widgetGet(WIDGET_KEY, { language: 'fr' });
  assert.equal(ack.success, true);
  const content = ack.data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(byType(content, 'value')[0].value, '1/2');
  assert.deepEqual(
    byType(content, 'status')[0].items.map((i) => [i.label, i.value]),
    [
      ['Garage', 'fermée'],
      ['Portail & allée', 'ouverte'],
      ['Connexion', 'réseau local'],
    ],
  );
  // Two doors and none chosen: only the refresh button.
  assert.deepEqual(
    byType(content, 'button').map((b) => b.action.key),
    ['refresh'],
  );
  await gladys.disconnect();
});

test('a widget bound to one door offers open and close, and they work', async () => {
  const { gladys, box, devices } = await startIntegration();
  const settings = { door: devices[0].external_id };
  const ack = await gladys.fake.widgetGet(WIDGET_KEY, { settings, language: 'de' });
  const content = ack.data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(
    byType(content, 'status')[0].items.map((i) => i.value),
    ['geschlossen', 'lokales Netzwerk'],
  );
  const buttons = byType(content, 'button');
  assert.deepEqual(
    buttons.map((b) => b.action.key),
    ['open', 'close', 'refresh'],
  );
  assert.equal(buttons[0].action.confirm, true, 'opening asks for a confirmation');

  const open = await gladys.fake.widgetAction(WIDGET_KEY, 'open', buttons[0].action.params, {
    settings,
  });
  assert.equal(open.success, true);
  assert.equal(open.data.message.es, 'Garage: orden enviada.');
  assert.equal(box.state.door(1).open, true);

  const again = await gladys.fake.widgetAction(WIDGET_KEY, 'open', buttons[0].action.params, {
    settings,
  });
  assert.equal(again.data.message.fr, 'Garage est déjà ouverte.');
  await gladys.disconnect();
});

test('the refresh button reads the doors again', async () => {
  const { gladys, box } = await startIntegration();
  box.state.door(2).open = false;
  const ack = await gladys.fake.widgetAction(WIDGET_KEY, 'refresh');
  assert.deepEqual(ack.data.message, TEXTS.refreshed);
  const content = (await gladys.fake.widgetGet(WIDGET_KEY)).data.content;
  assert.equal(byType(content, 'value')[0].value, '0/2');
  await gladys.disconnect();
});

test('an unknown widget action fails', async () => {
  const { gladys } = await startIntegration();
  const ack = await gladys.fake.widgetAction(WIDGET_KEY, 'explode');
  assert.equal(ack.success, false);
  await gladys.disconnect();
});

test('the widget explains a failed connection', async () => {
  const { gladys } = await startIntegration({ config: { ...CONFIG, password: 'nope' } });
  const content = (await gladys.fake.widgetGet(WIDGET_KEY)).data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(byType(content, 'text')[0].text, TEXTS.authFailed);
  assert.deepEqual(byType(content, 'status')[0].items, [
    { label: 'Connection', value: 'unreachable', icon: 'wifi-off', color: 'danger' },
  ]);
  await gladys.disconnect();
});

test('a degraded route is shown in orange, unknown states as a dash', () => {
  const content = buildContent(
    {
      udi: UDI,
      connected: true,
      transport: 'cloud',
      degraded: TEXTS.localFallback,
      error: null,
      doors: [{ id: 1, name: 'Garage', externalId: 'x', state: 'unknown' }],
    },
    {},
    'es',
  );
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(byType(content, 'value')[0].value, '–');
  assert.deepEqual(byType(content, 'status')[0].items.at(-1).color, 'warning');
  assert.equal(byType(content, 'status')[0].items[0].value, 'desconocido');
});
