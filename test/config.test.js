import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeConfig,
  normalizeLocalUrl,
  normalizeUdi,
  isConfigured,
  DEFAULT_CONFIG,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('the UDI is lower-cased, and refused unless hexadecimal (it becomes a host name)', () => {
  assert.equal(normalizeUdi(' 0A1B2C3D4E5F '), '0a1b2c3d4e5f');
  assert.equal(normalizeUdi('evil.example.com/x'), '');
  assert.equal(normalizeUdi(undefined), '');
});

test('the local address accepts an IP, a host:port or a full URL', () => {
  assert.equal(normalizeLocalUrl('192.168.1.20'), 'http://192.168.1.20');
  assert.equal(normalizeLocalUrl('somweb.local:8080'), 'http://somweb.local:8080');
  assert.equal(normalizeLocalUrl('http://192.168.1.20/index.php'), 'http://192.168.1.20');
  assert.equal(normalizeLocalUrl('https://somweb.home'), 'https://somweb.home');
  assert.equal(normalizeLocalUrl('ftp://192.168.1.20'), '');
  assert.equal(normalizeLocalUrl(''), '');
  assert.equal(normalizeLocalUrl('http://'), '');
});

test('the refresh interval is coerced and kept within 10 s and one hour', () => {
  assert.equal(normalizeConfig({ poll_interval: '60' }).poll_interval, 60);
  assert.equal(normalizeConfig({ poll_interval: 2 }).poll_interval, 10);
  assert.equal(normalizeConfig({ poll_interval: 99999 }).poll_interval, 3600);
  assert.equal(normalizeConfig({ poll_interval: 'abc' }).poll_interval, 30);
});

test('isConfigured needs an address and the credentials', () => {
  const base = { username: 'u', password: 'p' };
  assert.equal(isConfigured(normalizeConfig({ ...base, udi: 'abcdef' })), true);
  assert.equal(isConfigured(normalizeConfig({ ...base, local_url: '10.0.0.2' })), true);
  assert.equal(isConfigured(normalizeConfig(base)), false);
  assert.equal(isConfigured(normalizeConfig({ udi: 'abcdef', username: 'u' })), false);
});

test('GLADYS_PREFER_LOCAL defaults to true and only an explicit false disables it', () => {
  assert.equal(normalizeConfig().GLADYS_PREFER_LOCAL, true);
  assert.equal(normalizeConfig({ GLADYS_PREFER_LOCAL: true }).GLADYS_PREFER_LOCAL, true);
  assert.equal(normalizeConfig({ GLADYS_PREFER_LOCAL: false }).GLADYS_PREFER_LOCAL, false);
});
