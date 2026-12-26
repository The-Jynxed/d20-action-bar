// Turns the art settings into CSS variables. The CSS does the slicing (border-image),
// so one painted picture becomes corners, stretchable or tiled edges, and a middle.
import { MODULE_ID, setting } from "./constants.js";

/** "32", "32 40" or "32 40 32 40" -> four numbers (CSS shorthand order: top right bottom left). */
export function parseSlice(value) {
  const n = String(value ?? "").trim().split(/[\s,]+/).map(Number).filter(v => Number.isFinite(v) && v >= 0);
  if (!n.length) return [0, 0, 0, 0];
  const [a, b = a, c = a, d = b] = n;
  return [a, b, c, d];
}

/**
 * CSS url() with the full address. A relative address stored in a CSS variable is looked up from the stylesheet's
 * folder, not from Foundry's page, so "modules/..." would not be found. URL() also leaves %20 alone.
 */
export function cssUrl(path) {
  if (!path) return "none";
  try {
    return `url("${new URL(path, document.baseURI).href.replace(/"/g, "%22")}")`;
  } catch (err) {
    return "none";
  }
}
const url = cssUrl;

export function applyArt() {
  const root = document.documentElement.style;
  const set = (k, v) => root.setProperty(`--d20ab-${k}`, v);

  set("frame-img", url(setting("frameImage")));
  set("frame-slice", parseSlice(setting("frameSlice")).join(" "));
  set("frame-width", `${setting("frameWidth")}px`);
  set("frame-width-small", `${setting("frameWidth") / 2}px`); // the second bar
  set("frame-repeat", setting("frameRepeat"));
  set("bg-img", url(setting("backgroundImage")));
  const tile = setting("backgroundTile");
  set("bg-size", tile > 0 ? `${tile}px ${tile}px` : "auto");

  set("bg-under", `${setting("backgroundUnder")}px`);

  set("slot-border", url(setting("slotBorder")));
  set("slot-inset", `${setting("slotInset")}px`);

  set("portrait-ring", url(setting("portraitRing")));

  set("bar-img", url(setting("barImage")));
  set("bar-slice", parseSlice(setting("barSlice")).join(" "));
  set("bar-width", `${setting("barWidth")}px`);

  for (const k of ["hpFill", "spellFill", "resourceFill"]) {
    const v = setting(k);
    set(k.replace("Fill", "-fill"), v ? url(v) : "none");
  }
}

export { MODULE_ID };
