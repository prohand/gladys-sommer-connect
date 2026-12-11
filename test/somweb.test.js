import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SomwebClient,
  SomwebError,
  cloudUrl,
  parseDoors,
  parseDoorStatus,
  parseIsAdmin,
  parseUdi,
  parseWebToken,
} from '../src/somweb.js';
import { createFakeSomweb, UDI, USERNAME, PASSWORD } from './helpers/fake-somweb.js';

const PAGE = `<meta name="UDI" content="0A1B2C" />
<a href="/index.php?op=config">x</a>
<input type="submit" class="tab-door tab-door-active" name="tab-door1" id="tab-door1" value="Garage" />
<input type="submit" class="tab-door" name="tab-door3" id="tab-door3" value="Portail d&#039;entr&eacute;e &amp; co" />
<input id="webtoken" type="hidden" value="abc123" />`;

test('the login page is parsed like the SOMweb web interface serves it', () => {
  assert.deepEqual(parseDoors(PAGE), [
    { id: 1, name: 'Garage' },
    { id: 3, name: "Portail d'entrée & co" },
  ]);
  assert.equal(
    parseDoors(
      '<input type="submit" class="tab-door" name="tab-door4" id="tab-door4" value="Tor &Uuml;ber &bogus;" />',
    )[0].name,
    'Tor Über &bogus;',
  );
  assert.equal(parseWebToken(PAGE), 'abc123');
  assert.equal(parseUdi(PAGE), '0a1b2c');
  assert.equal(parseIsAdmin(PAGE), true);
  assert.equal(parseWebToken('<html></html>'), null);
  assert.equal(parseUdi('<html></html>'), null);
});

test('statusDoor.php answers OK for a closed door and FAIL for an open one', () => {
  assert.equal(parseDoorStatus('OK'), 'closed');
  assert.equal(parseDoorStatus('FAIL\n'), 'open');
  assert.equal(parseDoorStatus('ERROR'), 'unknown');
  assert.throws(
    () => parseDoorStatus('<html>login</html>'),
    (err) => err instanceof SomwebError && err.code === 'session',
  );
});

test('the cloud address is built from the UDI', () => {
  assert.equal(cloudUrl('0a1b2c'), 'https://0a1b2c.somweb.world');
});

test('the client logs in, keeps the session cookie across the redirect and drives a door', async () => {
  const box = createFakeSomweb();
  const client = new SomwebClient({
    baseUrl: cloudUrl(UDI),
    username: USERNAME,
    password: PASSWORD,
    fetch: box.fetch,
  });
  const info = await client.authenticate();
  assert.equal(info.udi, UDI);
  assert.equal(info.isAdmin, true);
  assert.deepEqual(info.doors, [
    { id: 1, name: 'Garage' },
    { id: 2, name: 'Portail & allée' },
  ]);
  assert.equal(await client.getDoorStatus(1), 'closed');
  assert.equal(await client.getDoorStatus(2), 'open');
  await client.toggleDoor(1);
  assert.equal(box.state.door(1).open, true);
  assert.equal(await client.getDoorStatus(1), 'open');
});

test('wrong credentials are an auth error, never a network one', async () => {
  const box = createFakeSomweb();
  const client = new SomwebClient({
    baseUrl: cloudUrl(UDI),
    username: USERNAME,
    password: 'wrong',
    fetch: box.fetch,
  });
  await assert.rejects(client.authenticate(), (err) => err.code === 'auth');
});

test('an expired session is reported as such, so the hub logs in again', async () => {
  const box = createFakeSomweb();
  const client = new SomwebClient({
    baseUrl: cloudUrl(UDI),
    username: USERNAME,
    password: PASSWORD,
    fetch: box.fetch,
  });
  await client.authenticate();
  box.state.expireSessions();
  await assert.rejects(client.getDoorStatus(1), (err) => err.code === 'session');
  await assert.rejects(client.toggleDoor(1), (err) => err.code === 'session');
});

test('an unreachable box is a network error that does not leak the password', async () => {
  const box = createFakeSomweb();
  const client = new SomwebClient({
    baseUrl: 'http://10.9.9.9',
    username: USERNAME,
    password: PASSWORD,
    fetch: box.fetch,
  });
  await assert.rejects(client.authenticate(), (err) => {
    assert.equal(err.code, 'network');
    assert.ok(!err.message.includes(PASSWORD));
    return true;
  });
});

test('an HTTP error status is reported', async () => {
  const client = new SomwebClient({
    baseUrl: 'http://box',
    username: USERNAME,
    password: PASSWORD,
    fetch: async () => new Response('down', { status: 503 }),
  });
  await assert.rejects(client.authenticate(), (err) => err.code === 'http');
});
