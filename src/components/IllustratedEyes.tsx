import { useImperativeHandle, useRef, type Ref } from "react";
import type { MausColor } from "@/lib/mascot";
import { put } from "./mascot-clock";
import { VIEW_SPAN } from "./mascot-motion";

// Each aperture follows the artwork in its own 256px coordinate system. The
// painted face stays intact beneath it and is shown unmodified while at rest.
type Eye = { x: number; y: number; path: string };
type Artwork = { lid: string; eyes: [Eye, Eye]; white?: string; large?: boolean };
const round = (x: number, y: number): Eye => ({
  x, y, path: `M${x - 32} ${y}a32 36 0 1 0 64 0a32 36 0 1 0-64 0`,
});
const art: Partial<Record<MausColor, Artwork>> = {
  blue: { lid: "#788cff", eyes: [
    { x: 103, y: 128, path: "M77 150C64 124 86 98 109 104C129 107 137 134 127 147Q124 155 77 150Z" },
    { x: 176, y: 113, path: "M151 136C138 114 156 84 181 89C204 91 211 121 200 132Q191 141 151 136Z" },
  ] },
  orange: { lid: "#ff8009", eyes: [
    { x: 100, y: 124, path: "M74 147C61 121 83 95 106 102C125 105 134 126 126 142Q98 139 74 147Z" },
    { x: 174, y: 109, path: "M151 134C135 113 151 82 180 86C199 88 206 109 200 124Q178 123 151 134Z" },
  ] },
  teal: { lid: "#48c8b8", eyes: [
    { x: 92, y: 124, path: "M62 122C62 87 119 89 122 126C125 158 62 159 62 122Z" },
    { x: 176, y: 138, path: "M146 136C146 100 204 104 207 139C208 174 146 171 146 136Z" },
  ] },
  purple: { lid: "#b488fa", eyes: [
    { x: 89, y: 117, path: "M61 129C56 105 75 89 96 96C116 101 123 131 106 145Q97 144 61 129Z" },
    { x: 157, y: 132, path: "M131 151C121 128 142 107 163 112C182 116 191 137 182 153Q158 150 131 151Z" },
  ] },
  pink: { lid: "#ffdf77", white: "#fff", large: true, eyes: [round(90, 136), round(164, 127)] },
  cyan: { lid: "#559cf1", white: "#fff", large: true, eyes: [round(89, 128), round(163, 136)] },
};

export type EyePainter = (amount: number, x: number, y: number, openness: number) => void;

export function IllustratedEyes({ color, uid, painter }: { color: MausColor; uid: string; painter: Ref<EyePainter> }) {
  const layout = art[color];
  const layer = useRef<SVGGElement>(null);
  const eyes = useRef<Array<SVGGElement | null>>([]);
  const pupils = useRef<Array<SVGEllipseElement | null>>([]);
  const lids = useRef<Array<SVGPathElement | null>>([]);
  useImperativeHandle(painter, (): EyePainter => (amount, x, y, openness) => {
    if (!layer.current || !layout) return;
    put(layer.current, "opacity", amount.toFixed(3));
    if (!amount) return;
    const shift = `translate(${(Math.tanh(x * 3) * 16).toFixed(2)} ${(Math.tanh(y * 3) * 11).toFixed(2)})`;
    layout.eyes.forEach((eye, i) => {
      const pupil = pupils.current[i], aperture = eyes.current[i], lid = lids.current[i];
      if (!pupil || !aperture || !lid) return;
      put(pupil, "transform", shift);
      put(aperture, "transform", `translate(0 ${eye.y}) scale(1 ${openness.toFixed(3)}) translate(0 ${-eye.y})`);
      put(lid, "opacity", openness < 0.2 ? "1" : "0");
    });
  }, [layout]);
  if (!layout) return null;
  const ink = layout.large ? "#201c22" : "#111014";
  return <g ref={layer} data-illustrated-eyes={color} opacity="0" pointerEvents="none"
    transform={`translate(-15 -15) scale(${VIEW_SPAN / 256})`}>
    {layout.eyes.map((eye, i) => {
      const clip = `${uid}-eye-${i}`;
      return <g key={i}>
        <clipPath id={clip}><path d={eye.path} /></clipPath>
        <path d={eye.path} fill={layout.lid} stroke={layout.lid} strokeWidth="3" />
        <g ref={node => { eyes.current[i] = node; }} data-illustrated-aperture="" clipPath={`url(#${clip})`}>
          <path d={eye.path} fill={layout.white ?? "#fffbf2"} />
          <ellipse ref={node => { pupils.current[i] = node; }} data-illustrated-pupil=""
            cx={eye.x} cy={eye.y} rx={layout.large ? 14 : 12} ry={layout.large ? 21 : 19} fill={ink} />
        </g>
        <path ref={node => { lids.current[i] = node; }} d={`M${eye.x - 18} ${eye.y}q18 9 36 0`}
          stroke={ink} strokeWidth="6" fill="none" strokeLinecap="round" opacity="0" />
      </g>;
    })}
  </g>;
}
