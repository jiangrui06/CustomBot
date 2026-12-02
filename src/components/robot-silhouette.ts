import type { CursorSilhouette } from "./CursorAvatar";

// Original CustomBot geometry in the existing 228.541-unit face coordinate system.
// Keep the shared expression/clock engine, imperative handle and persisted body IDs.
export function robotSilhouette(lightScreen: boolean): CursorSilhouette {
  return {
    name: "Cursor",
    fit: "translate(0 0)",
    anchor: { x: 114, y: 128, scale: 0.7 },
    body: `<rect x="8" y="8" width="212" height="212" rx="62" fill="{{GRADIENT}}" opacity=".12"/>
      <path d="M114 32v20" stroke="{{GRADIENT}}" stroke-width="9" stroke-linecap="round"/>
      <circle cx="114" cy="28" r="9" fill="{{GRADIENT}}"/>
      <rect x="25" y="95" width="14" height="48" rx="7" fill="{{GRADIENT}}"/>
      <rect x="189" y="95" width="14" height="48" rx="7" fill="{{GRADIENT}}"/>
      <rect x="35" y="51" width="158" height="146" rx="47" fill="{{GRADIENT}}"/>
      <rect x="54" y="77" width="120" height="91" rx="29" fill="${lightScreen ? '#edf2f6' : '#243344'}"/>
      <path d="M98 181h32" stroke="white" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>`,
    clip: '<rect x="54" y="77" width="120" height="91" rx="29"/>',
  };
}
