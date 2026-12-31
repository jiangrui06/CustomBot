import type { MausColor } from "@/lib/mascot";
import type { CursorSilhouette } from "./CursorAvatar";

export const COMPANION_INK = "#202338";
// Resting poses from the cursor face library. Live states and user-selected
// expressions keep their own animation pools.
export const companionRest: Record<MausColor, number> = {
  green: 0, blue: 17, red: 19, orange: 17, purple: 0, cyan: 19,
  pink: 8, yellow: 6, teal: 19, coral: 8, silver: 17, chrome: 6,
};
const cream = "#fffbea";
const paint = "{{GRADIENT}}";

const berry = "M13 130C13 69 52 30 115 30C176 30 216 68 216 131C216 193 181 216 113 216C46 216 13 192 13 130Z";
const pebble = "M63 36Q81 28 159 36Q205 40 209 81L214 155Q216 197 177 207L67 215Q23 211 20 171L14 91Q14 49 63 36Z";
const bun = "M14 157C14 105 46 35 115 35C188 35 216 116 216 165C216 193 194 207 170 208L68 216Q14 218 14 157Z";
const cat = "M26 83Q35 67 43 60L32 12Q31 4 39 9L84 36Q110 31 144 36L190 10Q198 6 195 15L184 63Q209 81 211 119L209 161Q205 216 145 215L71 211Q14 210 16 151L17 117Q17 96 26 83Z";
const petals = "M75 33C90 -1 137 -1 153 33C191 20 217 51 208 84C242 101 236 145 209 158C215 195 185 220 153 210C132 237 93 237 75 210C39 221 10 195 19 158C-12 144 -13 100 20 84C10 51 38 20 75 33Z";
const round = "M12 121C12 61 54 18 114 18S216 61 216 121S174 223 114 223S12 181 12 121Z";
const cap = `<path fill="${COMPANION_INK}" d="M34 58Q54 25 101 21C107 1 132 2 137 22Q175 27 192 56Q200 68 182 67L44 70Q22 70 34 58Z"/><path d="M30 64Q115 59 213 53" stroke="${COMPANION_INK}" stroke-width="15" stroke-linecap="round"/>`;
const leaves = '<path fill="#087d57" d="M108 54Q72 47 70 14Q100 9 113 31Q129 1 159 6Q159 40 108 54Z"/>';
const crest = '<path fill="#fa553c" d="M70 51Q88 -14 123 22L166 13Q156 34 127 46Z"/>';
const phones = `<path d="M14 132V100C14 -18 214 -18 214 100V132" fill="none" stroke="${COMPANION_INK}" stroke-width="14"/><g fill="${COMPANION_INK}"><rect x="-1" y="103" width="29" height="57" rx="14"/><rect x="200" y="103" width="29" height="57" rx="14"/></g>`;
const scarf = '<path fill="#fffbea" d="M44 196Q113 211 182 191Q151 222 102 219Q65 218 44 196Z"/>';
const cheeks = '<g fill="#ff6646"><ellipse cx="47" cy="142" rx="15" ry="7"/><ellipse cx="182" cy="145" rx="15" ry="7"/></g>';
const bangs = `<path d="M75 40Q88 5 101 34Q118 -2 132 31Q145 6 159 34" fill="none" stroke="${COMPANION_INK}" stroke-width="12" stroke-linecap="round"/>`;
const brows = `<path d="M48 83L75 74M150 73L177 82" fill="none" stroke="${COMPANION_INK}" stroke-width="9" stroke-linecap="round"/>`;

type Portrait = { shape: string; accent: string; eyes: "plain" | "round" | "glasses" | "visor" | "oval" };
const portraits: Record<MausColor, Portrait> = {
  green: { shape: round, accent: bangs, eyes: "oval" },
  blue: { shape: "M22 67L68 40L158 36L207 68L216 162L169 210L75 217L11 168Z", accent: cap + cheeks, eyes: "plain" },
  red: { shape: berry, accent: leaves + brows, eyes: "round" },
  orange: { shape: bun, accent: crest + brows, eyes: "round" },
  purple: { shape: petals, accent: "", eyes: "oval" },
  cyan: { shape: pebble, accent: cap, eyes: "round" },
  pink: { shape: cat, accent: cheeks, eyes: "plain" },
  yellow: { shape: round, accent: crest, eyes: "glasses" },
  teal: { shape: cat, accent: "", eyes: "glasses" },
  coral: { shape: pebble, accent: leaves, eyes: "round" },
  silver: { shape: berry, accent: phones, eyes: "glasses" },
  chrome: { shape: pebble, accent: phones + scarf, eyes: "visor" },
};

// Use only authored geometry here. The renderer applies the validated body colour
// through its own gradient and animates the pupils, expressions and mouth.
export function companionSilhouette(color: MausColor, whiteFace: boolean, compact: boolean): CursorSilhouette {
  const { shape, accent, eyes } = portraits[color] ?? portraits.green;
  const paper = whiteFace ? COMPANION_INK : cream;
  const outline = whiteFace ? cream : COMPANION_INK;
  const glasses = eyes === "glasses";
  const lens = glasses
    ? `<path d="M17 112L49 115M106 117Q114 110 124 117M180 115L211 118" fill="none" stroke="${outline}" stroke-width="9"/>`
    : "";
  const backing = eyes === "plain" ? ""
    : eyes === "visor" ? `<rect x="28" y="77" width="172" height="80" rx="34" fill="${paper}"/>`
    : eyes === "oval" ? `<ellipse cx="114" cy="116" rx="71" ry="50" fill="${paper}"/>`
    : `${lens}<g fill="${paper}" stroke="${glasses ? outline : "none"}" stroke-width="${compact ? 10 : 8}">
        <ellipse cx="79" cy="115" rx="${glasses ? 32 : 28}" ry="37"/>
        <ellipse cx="149" cy="117" rx="${glasses ? 32 : 28}" ry="37"/>
      </g>`;
  const clip = `<path d="${shape}"/>`;
  return {
    name: "Cursor",
    fit: "translate(0 0)",
    anchor: { x: 114, y: 119, scale: 1.24 },
    body: `<path d="${shape}" fill="${paint}"/>${accent}${backing}`,
    clip,
  };
}
