/* Where the sun stands. Nearly overhead, so the bouquet's shadow falls right under it at the stems' feet instead of off
   to one side; turned to the back-left, so the side camera sees the soft shadow in front. No three import: tests read it. */
export const SUN_TILT_DEG = 8;     // from the vertical
export const SUN_TURN_DEG = 225;   // from +X towards +Z: x < 0, z < 0, the back-left (the camera looks from +Z)
const SUN_DISTANCE = 4;            // × R

const rad = (deg) => deg * Math.PI / 180;

/** @param {number} R the bouquet's radius @returns {{x:number,y:number,z:number}} */
export function sunPosition(R) {
  const tilt = rad(SUN_TILT_DEG), turn = rad(SUN_TURN_DEG), d = SUN_DISTANCE * R;
  return { x: d * Math.sin(tilt) * Math.cos(turn), y: d * Math.cos(tilt), z: d * Math.sin(tilt) * Math.sin(turn) };
}

/** Horizontal distance from the axis of the shadow, on the floor, of the point (0, topY, 0). */
export function shadowOffset(R, topY, floorY) {
  return (topY - floorY) * Math.tan(rad(SUN_TILT_DEG));
}
