// Draws one glass sphere (health or mana) as inline SVG. Every layer is a picture from the settings,
// SVG or PNG, stacked in this order: empty glass, liquid (cut off at the level), glass highlight, ring.
// This file uses nothing from Foundry, so it can be tested on its own.

/** The picture is 200 x 200 units; the liquid sits in a circle of this radius around the middle. */
export const LIQUID_R = 82;
const C = 100;

const n = v => Number(v.toFixed(2));
const attr = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const image = (href, extra = "") => (href ? `<image href="${attr(href)}" x="0" y="0" width="200" height="200"${extra}/>` : "");

/** Thin arc just inside the ring. side -1 climbs the left edge from the bottom, 1 climbs the right edge. */
function sideArc(share, side, color, cls) {
  const s = Math.max(0, Math.min(1, share));
  if (!s) return "";
  const r = LIQUID_R - 4, a = Math.PI * Math.min(s, 0.999);
  const x = C + side * r * Math.sin(a), y = C + r * Math.cos(a);
  const d = `M${C},${C + r} A${r},${r} 0 0 ${side < 0 ? 1 : 0} ${n(x)},${n(y)}`;
  return `<g class="${cls}" fill="none"><path d="${d}" stroke="#1a0d04" stroke-width="8"/><path d="${d}" stroke="${color}" stroke-width="5"/></g>`;
}

/**
 * @param {object} o
 * @param {string} o.uid         unique on the page (used for the clip shapes)
 * @param {number} o.value       current value
 * @param {number} o.max         full value
 * @param {number} [o.temp]      temporary hit points: pale gold arc up the left edge
 * @param {number} [o.nonlethal] nonlethal damage: lilac arc up the right edge
 * @param {string} [o.color]     plain liquid color, used when no liquid picture is set
 * @param {{back?:string, fill?:string, glass?:string, ring?:string}} o.art picture addresses; blank ones are skipped
 */
export function orbSvg({ uid, value, max, temp = 0, nonlethal = 0, color = "#c4281f", art = {} }) {
  const id = String(uid).replace(/[^\w-]/g, "_");
  const full = Math.max(Number(max) || 0, 1);
  const level = Math.max(0, Math.min(1, (Number(value) || 0) / full));
  const top = C + LIQUID_R - 2 * LIQUID_R * level;
  const liquid = extra => (art.fill ? image(art.fill, extra) : `<circle cx="${C}" cy="${C}" r="${LIQUID_R}" fill="${attr(color)}"${extra}/>`);

  let fill = "";
  if (level > 0) {
    fill = `<g clip-path="url(#${id}-level)">${liquid("")}</g>`;
    // The surface: the same liquid picture, brightened, seen through a flat oval at the level.
    if (level < 0.985) {
      const half = Math.sqrt(Math.max(0, LIQUID_R ** 2 - (top - C) ** 2));
      fill = `
      <clipPath id="${id}-surface"><ellipse cx="${C}" cy="${n(top)}" rx="${n(half)}" ry="${n(half * 0.13)}"/></clipPath>
      <filter id="${id}-bright" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feComponentTransfer>
        <feFuncR type="linear" slope="1.25" intercept="0.14"/><feFuncG type="linear" slope="1.25" intercept="0.14"/><feFuncB type="linear" slope="1.25" intercept="0.14"/>
      </feComponentTransfer></filter>
      ${fill}
      <g clip-path="url(#${id}-surface)">${liquid(` filter="url(#${id}-bright)"`)}</g>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      <clipPath id="${id}-level"><rect x="0" y="${n(top)}" width="200" height="${n(200 - top)}"/></clipPath>
      ${image(art.back)}
      ${fill}
      ${sideArc(temp / full, -1, "#ffe68a", "temp")}
      ${sideArc(nonlethal / full, 1, "#c8c8ff", "nonlethal")}
      ${image(art.glass)}
      ${image(art.ring)}
    </svg>`;
}
