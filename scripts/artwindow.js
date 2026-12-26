// The GM's art window: a small picture of every piece, with Choose and Reset for each one.
import { MODULE_ID, t, setting, escape, FilePickerClass } from "./constants.js";
import { cssUrl } from "./art.js";
import { openSlicer } from "./slicer.js";

/** Pieces in the order they are shown. "with" lists the numbers that belong to a picture and reset along with it. */
const PIECES = {
  bar: {
    frameImage: { with: ["frameSlice", "frameWidth", "frameRepeat"], slicer: "frame" },
    backgroundImage: { with: ["backgroundTile", "backgroundUnder"] },
    slotBorder: { with: ["slotInset"] },
    portraitRing: {},
  },
  spheres: { orbBack: {}, orbHealth: {}, orbMana: {}, orbGlass: {}, orbRing: {} },
  straight: {
    barImage: { with: ["barSlice", "barWidth"], slicer: "bar" },
    hpFill: {}, spellFill: {}, resourceFill: {},
  },
};
const ALL = Object.assign({}, ...Object.values(PIECES));

const NUMBERS = {
  frameWidth: [0, 128], frameRepeat: "choices", backgroundTile: [0, 1024], backgroundUnder: [0, 64], slotInset: [0, 24], barWidth: [0, 32],
};

const registered = key => game.settings.settings.get(`${MODULE_ID}.${key}`);
const isDefault = key => setting(key) === registered(key).default;
const name = key => escape(t(`Art.${key}`));

async function reset(keys) {
  for (const key of keys) if (!isDefault(key)) await game.settings.set(MODULE_ID, key, registered(key).default);
}

function fileName(path) {
  const file = path.split("/").pop();
  try { return decodeURIComponent(file); } catch (err) { return file; } // a lone % in the name
}

function card(key, piece) {
  const path = setting(key);
  const file = path ? fileName(path) : t("Art.none");
  const same = [key, ...(piece.with ?? [])].every(isDefault);
  return `
    <div class="piece" data-key="${key}">
      <div class="thumb"><span style="background-image:${escape(cssUrl(path))}"></span></div>
      <div class="info">
        <strong data-tooltip="${escape(t(`Settings.${key}.Hint`))}">${name(key)}</strong>
        <small>${escape(same ? t("Art.included") : file)}</small>
        <div class="buttons">
          <button type="button" data-act="choose">${escape(t("Art.choose"))}</button>
          ${piece.slicer ? `<button type="button" data-act="slice">${escape(t("Art.cuts"))}</button>` : ""}
          <button type="button" data-act="reset" ${same ? "disabled" : ""}>${escape(t("Art.reset"))}</button>
        </div>
      </div>
    </div>`;
}

function numberRow(key, range) {
  const label = `<span>${escape(t(`Settings.${key}.Name`))}</span>`;
  const tip = `data-tooltip="${escape(t(`Settings.${key}.Hint`))}"`;
  if (range === "choices") {
    return `<label ${tip}>${label}<select data-number="${key}">${Object.entries(registered(key).choices).map(([v, text]) => `<option value="${v}" ${setting(key) === v ? "selected" : ""}>${escape(text)}</option>`).join("")}</select></label>`;
  }
  return `<label ${tip}>${label}<input type="number" data-number="${key}" min="${range[0]}" max="${range[1]}" step="1" value="${setting(key)}"></label>`;
}

let current = null;
let WindowClass = null;

/** Built on first use, because Foundry's classes only exist once it has started. */
export function artWindowClass() {
  if (WindowClass) return WindowClass;
  WindowClass = class D20abArtWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "d20ab-art",
      classes: ["d20ab-art"],
      window: { title: "D20AB.Art.title", icon: "fas fa-palette", resizable: true },
      position: { width: 720, height: 680 },
    };

    async _renderHTML() {
      const groups = Object.entries(PIECES).map(([group, pieces]) => `
        <h3>${escape(t(`Art.groups.${group}`))}</h3>
        <div class="pieces">${Object.entries(pieces).map(([k, p]) => card(k, p)).join("")}</div>`).join("");
      return `
        <p class="note">${escape(t("Art.intro"))}</p>
        ${groups}
        <details ${this._open ? "open" : ""}><summary>${escape(t("Art.fine"))}</summary>
          <div class="numbers">${Object.entries(NUMBERS).map(([k, r]) => numberRow(k, r)).join("")}</div>
        </details>
        <footer><button type="button" data-act="reset-all"><i class="fas fa-rotate-left"></i> ${escape(t("Art.resetAll"))}</button></footer>`;
    }

    _replaceHTML(html, content) {
      const top = content.scrollTop;
      content.innerHTML = html;
      content.scrollTop = top;
      if (content.dataset.wired) return;
      content.dataset.wired = "1";
      content.addEventListener("click", ev => this._click(ev));
      content.addEventListener("change", ev => this._change(ev));
      content.addEventListener("toggle", ev => { if (ev.target.tagName === "DETAILS") this._open = ev.target.open; }, true);
    }

    async _click(ev) {
      const b = ev.target.closest("button[data-act]");
      if (!b) return;
      const key = b.closest(".piece")?.dataset.key;
      const piece = ALL[key];
      if (b.dataset.act === "choose") {
        return new (FilePickerClass())({
          type: "image",
          current: setting(key),
          callback: path => game.settings.set(MODULE_ID, key, path),
        }).render(true);
      }
      if (b.dataset.act === "slice") return openSlicer(piece.slicer);
      if (b.dataset.act === "reset") return reset([key, ...(piece.with ?? [])]);
      if (b.dataset.act === "reset-all") {
        const yes = await foundry.applications.api.DialogV2.confirm({
          window: { title: t("Art.resetAll") },
          content: `<p>${escape(t("Art.resetAllAsk"))}</p>`,
          rejectClose: false,
        });
        if (yes) await reset(Object.entries(ALL).flatMap(([k, p]) => [k, ...(p.with ?? [])]));
      }
    }

    _change(ev) {
      const i = ev.target.closest("[data-number]");
      if (!i) return;
      const range = NUMBERS[i.dataset.number];
      const value = range === "choices" ? i.value : Math.max(range[0], Math.min(range[1], Math.round(Number(i.value) || 0)));
      game.settings.set(MODULE_ID, i.dataset.number, value);
    }
  };
  return WindowClass;
}

export function openArt() {
  if (!game.user.isGM) return ui.notifications.warn(t("Slicer.gmOnly"));
  current = foundry.applications.instances?.get("d20ab-art") ?? new (artWindowClass())();
  return current.render({ force: true });
}

/** Called when any art setting changes, so the pictures stay right. */
export function refreshArt() {
  const open = foundry.applications?.instances?.get("d20ab-art");
  if (open) open.render();
}
