import type { EyePainter } from "./IllustratedEyes";
import { blinkOpenness } from "./mascot-motion";

const LOOK_SMOOTHING = 0.86;
const FADE_SMOOTHING = 0.63;
const SETTLED = 0.002;

interface GazeState {
  look: number[];
  lookTarget: readonly number[];
  hovered: boolean;
  eyeEngagement: number;
  blinkStart: number | null;
  props: { reduced: boolean };
}

// Both face styles share the mascot clock. Request another frame only while
// the gaze or the fade between the artwork and the animated eyes is moving.
export function stepGaze(e: GazeState, dt: number, now: number, paint: EyePainter | null): boolean {
  const k = 1 - Math.pow(LOOK_SMOOTHING, dt * 60);
  let moving = false;
  for (let axis = 0; axis < 2; axis++) {
    const gap = e.lookTarget[axis] - e.look[axis];
    if (Math.abs(gap) < SETTLED) e.look[axis] = e.lookTarget[axis];
    else {
      e.look[axis] += gap * k;
      moving = true;
    }
  }
  if (!paint) {
    e.eyeEngagement = 0;
    return moving;
  }

  const focus = !e.props.reduced && e.hovered ? 1 : 0;
  const gap = focus - e.eyeEngagement;
  if (e.props.reduced || Math.abs(gap) < SETTLED) e.eyeEngagement = focus;
  else {
    e.eyeEngagement += gap * (1 - Math.pow(FADE_SMOOTHING, dt * 60));
    moving = true;
  }
  const openness = e.blinkStart === null ? 1 : blinkOpenness(now - e.blinkStart) ?? 1;
  paint(e.eyeEngagement, e.look[0], e.look[1], openness);
  return moving;
}
