const test = require('node:test');
const assert = require('node:assert/strict');
const { tiltAvailability } = require('../js/tilt-ui.js');

const phone = { hasEvent: true, coarse: true, reduced: false, needsPermission: false };

test('an Android phone can sway at once', () => assert.equal(tiltAvailability(phone), 'ready'));
test('an iPhone asks for the motion sensor first', () => assert.equal(tiltAvailability({ ...phone, needsPermission: true }), 'ask'));
test('no orientation event: no button', () => assert.equal(tiltAvailability({ ...phone, hasEvent: false }), 'none'));
test('a mouse (fine pointer): no button', () => assert.equal(tiltAvailability({ ...phone, coarse: false }), 'none'));
test('reduced motion: no button', () => assert.equal(tiltAvailability({ ...phone, reduced: true }), 'none'));
