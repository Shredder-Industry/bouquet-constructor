/* «Оживить» (docs/superpowers/specs/2026-12-07-stage-wow-design.md): whether this device gets the tilt button, and how it
   switches on. Pure helper here; js/app.js wires the button. Classic script in an IIFE (helpers private,
   tests/scripts.test.js); module.exports in Node tests. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  /**
   * @param {{hasEvent: boolean, coarse: boolean, reduced: boolean, needsPermission: boolean}} env
   *   hasEvent: DeviceOrientationEvent exists; coarse: a finger is the pointer; reduced: prefers-reduced-motion;
   *   needsPermission: DeviceOrientationEvent.requestPermission is a function (iOS Safari)
   * @returns {'none'|'ask'|'ready'} none: no button; ask: the first tap asks for the sensor; ready: the tap switches it on
   */
  function tiltAvailability({ hasEvent, coarse, reduced, needsPermission }) {
    if (!hasEvent || !coarse || reduced) return 'none';
    return needsPermission ? 'ask' : 'ready';
  }

  root.tiltAvailability = tiltAvailability;
  if (inNode) module.exports = { tiltAvailability };
})(typeof window !== 'undefined' ? window : globalThis);
