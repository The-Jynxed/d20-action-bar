// The bar's own menu: a short list of groups, each opening a submenu beside it. Every change applies at once.
// It opens from the sliders icon on a bar, and from Foundry's settings page.
import { MODULE_ID, MAX_SLOTS, t, setting, escape } from "./constants.js";
import { getAdapter } from "./adapters.js";
import { homeActor } from "./targets.js";
import { openArt } from "./artwindow.js";
import { openLog } from "./logwindow.js";

const label = key => escape(t(`Panel.${key}`));
const help = key => `<i class="fas fa-circle-question help" data-tooltip="${escape(t(`Settings.${key}.Hint`))}"></i>`;

/* ---------------- Rows ---------------- */

const check = key => `
  <label class="row"><input type="checkbox" data-set="${key}" ${setting(key) ? "checked" : ""}><span>${label(key)}</span>${help(key)}</label>`;

const choice = (key, options, now = setting(key)) => `
  <div class="row stack"><span>${label(key)}${help(key)}</span>
    <select data-set="${key}" aria-label="${label(key)}">${options.map(([v, text]) => `<option value="${v}" ${now === v ? "selected" : ""}>${escape(text)}</option>`).join("")}</select>
  </div>`;

/** Side or center. A bar moved by hand is in neither, so it shows that, and picking either one brings it back. */
function placeChoice() {
  const moved = Number.isFinite(setting("secondPosition")?.left);
  const options = [["side", t("Place.side")], ["center", t("Place.center")]];
  if (moved) options.unshift(["moved", t("Place.moved")]);
  return choice("secondPlace", options, moved ? "moved" : undefined);
}

const show = (value, unit) => (unit === "%" ? `${Math.round(value * 100)}%` : `${value}${unit}`);
const slider = (key, min, max, step, unit = "") => `
  <div class="row range"><span>${label(key)}</span>
    <input type="range" data-set="${key}" data-unit="${unit}" aria-label="${label(key)}" min="${min}" max="${max}" step="${step}" value="${setting(key)}">
    <output>${show(setting(key), unit)}</output>
  </div>`;

const button = (action, text, extra = "") => `<button type="button" data-act="${action}" ${extra}>${escape(text)}</button>`;

/** "My default character: Naoki" with a button to use the character on this bar, and one to clear it. */
function rolePicker(flag, actor) {
  const uuid = game.user.getFlag(MODULE_ID, flag);
  let picked = null;
  try { picked = uuid ? fromUuidSync(uuid) : null; } catch (err) { /* gone */ }
  const none = flag === "defaultActor" && game.user.character
    ? t("Panel.assigned", { name: game.user.character.name })
    : t("Panel.nobody");
  // In minion mode the default character already has the main bar, so don't offer it for the small one.
  const useful = actor && actor.uuid !== uuid && !(flag === "secondActor" && setting("secondBar") === "minion" && actor === homeActor());
  return `
    <div class="row stack"><span>${label(flag)}: <strong>${escape(picked?.name ?? none)}</strong></span>
      <div class="buttons">
        ${useful ? button("pick", t("Panel.use", { name: actor.name }), `data-flag="${flag}"`) : ""}
        ${uuid ? button("unpick", t("Panel.clear"), `data-flag="${flag}"`) : ""}
      </div>
      ${!useful && !uuid ? `<p class="note">${label("howToPick")}</p>` : ""}
    </div>`;
}

/* ---------------- Groups ---------------- */

const GROUPS = {
  characters: {
    icon: "fa-user",
    body: ({ actor }) => [
      rolePicker("defaultActor", actor),
      check("showDefault"),
      check("followTurn"),
      choice("secondBar", [["off", t("Second.off")], ["minion", t("Second.minion")], ["two", t("Second.two")]]),
      setting("secondBar") === "off" ? "" : rolePicker("secondActor", actor),
      setting("secondBar") === "minion" && !homeActor() ? `<p class="note">${label("needsDefault")}</p>` : "",
    ],
  },
  bars: {
    icon: "fa-heart-pulse",
    body: ({ actor, bar }) => {
      const all = actor ? getAdapter()?.bars(actor) ?? [] : [];
      if (!all.length) return [`<p class="note">${escape(t(actor ? "Ui.noBars" : "Panel.noCharacter"))}</p>`];
      const keys = bar.getBarKeys(actor);
      const chosen = keys ?? bar.autoBars(all).map(b => b.key);
      return [
        `<p class="note">${escape(t("Panel.barsFor", { name: actor.name }))}</p>`,
        ...all.map(b => `<label class="row"><input type="checkbox" data-bar="${escape(b.key)}" ${chosen.includes(b.key) ? "checked" : ""}><span>${escape(b.label)} <small>${b.value} / ${b.max}</small></span></label>`),
        keys ? `<div class="buttons">${button("auto", t("Ui.auto"))}</div>` : "",
      ];
    },
  },
  layout: {
    icon: "fa-ruler-combined",
    body: () => [
      slider("slotCount", 1, MAX_SLOTS, 1),
      slider("slotsPerRow", 1, MAX_SLOTS, 1),
      slider("slotSize", 28, 96, 2, "px"),
      slider("scale", 0.5, 2, 0.05, "%"),
      setting("showOrbs") ? slider("orbSize", 64, 220, 4, "px") : "",
      setting("secondBar") === "off" ? "" : `<h4>${label("smallBar")}</h4>${placeChoice()}${slider("secondSlots", 1, 12, 1)}${slider("secondScale", 0.4, 1.5, 0.01, "%")}`,
      `<div class="buttons">${button("recenter", t("Panel.recenter"))}</div>`,
    ],
  },
  look: {
    icon: "fa-eye",
    body: () => [
      check("showOrbs"),
      check("showPortrait"),
      check("showNumbers"),
      choice("fadeMode", [["off", t("Fade.off")], ["foundry", t("Fade.foundry")], ["hover", t("Fade.hover")]]),
      setting("fadeMode") === "hover" ? slider("fadeOpacity", 0, 1, 0.05, "%") : "",
    ],
  },
  keys: {
    icon: "fa-keyboard",
    body: ({ reload }) => [
      check("replaceHotbar"),
      reload ? `<p class="note">${label("reloadNote")}</p><div class="buttons">${button("reload", t("Panel.reload"))}</div>` : "",
      check("lockBar"),
      choice("emptyUse", [["sound", t("Empty.sound")], ["macro", t("Empty.macro")]]),
      `<div class="buttons">${button("controls", t("Panel.controls"))}</div>`,
    ],
  },
};

/* ---------------- The panel ---------------- */

let panel = null; // { el, bar, actor, group, reload, release }

export function closeMenu() {
  panel?.release();
  panel?.el.remove();
  panel = null;
}

/**
 * @param {object} o
 * @param {ActionBar} o.bar        the bar it was opened from (the main bar when opened from Foundry's settings)
 * @param {HTMLElement} [o.anchor] the icon to open next to; without one the panel opens in the middle of the screen
 * @param {string} [o.group]       submenu to open straight away
 */
export function openMenu({ bar, anchor = null, group = null }) {
  const again = panel && anchor && panel.anchor === anchor;
  closeMenu();
  if (again) return; // a second click on the same icon closes it

  const el = document.createElement("section");
  el.id = "d20ab-panel";
  el.tabIndex = -1;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", t("Panel.title"));
  document.body.appendChild(el);

  const outside = ev => {
    if (!el.contains(ev.target) && !anchor?.contains(ev.target) && !ev.target.closest?.("#tooltip")) closeMenu();
  };
  const escapeKey = ev => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopPropagation(); // otherwise Foundry opens its own menu
    closeMenu();
    anchor?.focus?.();
  };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", escapeKey, true);
  panel = {
    el, bar, anchor, group, reload: false,
    actor: bar?.actor ?? null,
    release: () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escapeKey, true);
    },
  };
  el.addEventListener("click", onClick);
  el.addEventListener("input", onInput);
  el.addEventListener("change", onChange);
  // Typing in the panel must not reach Foundry's keys (number keys would use the bar's buttons).
  el.addEventListener("keydown", ev => ev.stopPropagation());
  draw();
  el.focus({ preventScroll: true }); // Tab then goes to the first line of the menu
}

function draw() {
  const { el, group } = panel;
  const items = Object.entries(GROUPS).map(([key, g]) => `
    <button type="button" data-group="${key}" aria-expanded="${key === group}" class="${key === group ? "open" : ""}">
      <i class="fas ${g.icon}"></i><span>${label(`groups.${key}`)}</span><i class="fas fa-chevron-right go"></i>
    </button>`).join("");
  const art = game.user.isGM ? `<button type="button" data-act="art"><i class="fas fa-palette"></i><span>${label("groups.art")}</span><i class="fas fa-up-right-from-square go"></i></button>` : "";
  const log = `<button type="button" data-act="log"><i class="fas fa-triangle-exclamation"></i><span>${label("groups.log")}</span><i class="fas fa-up-right-from-square go"></i></button>`;
  el.innerHTML = `
    <nav>${items}${art}${log}</nav>
    ${group ? `<div class="sub"><h3>${label(`groups.${group}`)}</h3>${GROUPS[group].body(panel).join("")}</div>` : ""}`;
  place();
}

/** Redraws the open submenu and keeps the keyboard where it was. */
function redraw() {
  if (!panel) return;
  const a = document.activeElement;
  const where = ["set", "bar", "act", "group"].map(k => (a?.dataset?.[k] ? `[data-${k}="${CSS.escape(a.dataset[k])}"]` : "")).find(Boolean);
  const top = panel.el.querySelector(".sub")?.scrollTop ?? 0;
  draw();
  const sub = panel.el.querySelector(".sub");
  if (sub) sub.scrollTop = top;
  ((where && panel.el.querySelector(where)) || panel.el).focus({ preventScroll: true });
}

/** Above the icon it came from, always wholly on the screen. */
function place() {
  const { el, anchor } = panel;
  const w = el.offsetWidth, h = el.offsetHeight, gap = 8;
  const a = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
  // The groups list stays put when a submenu opens beside it, so place by the list, not by the whole panel.
  panel.left ??= a ? a.right - 208 : Math.max(gap, (window.innerWidth - 520) / 2);
  panel.bottom ??= a ? window.innerHeight - a.top + gap : Math.max(gap, (window.innerHeight - 420) / 2);
  el.style.left = `${Math.max(gap, Math.min(window.innerWidth - w - gap, panel.left))}px`;
  el.style.bottom = `${Math.max(gap, Math.min(window.innerHeight - h - gap, panel.bottom))}px`;
}

/* ---------------- What the controls do ---------------- */

async function onClick(ev) {
  const b = ev.target.closest("button");
  if (!b || !panel) return;
  if (b.dataset.group) {
    panel.group = panel.group === b.dataset.group ? null : b.dataset.group;
    return redraw();
  }
  const { bar, actor } = panel;
  switch (b.dataset.act) {
    case "pick": await game.user.setFlag(MODULE_ID, b.dataset.flag, actor.uuid); break;
    case "unpick": await game.user.unsetFlag(MODULE_ID, b.dataset.flag); break;
    case "auto": await bar.clearBarKeys(actor); break;
    case "recenter":
      await game.settings.set(MODULE_ID, "position", {});
      await game.settings.set(MODULE_ID, "secondPosition", {});
      break;
    case "reload": return window.location.reload();
    case "controls": closeMenu(); return openControls();
    case "art": closeMenu(); return openArt();
    case "log": closeMenu(); return openLog();
  }
  redraw();
}

function onInput(ev) {
  const i = ev.target;
  if (i.type !== "range") return;
  i.nextElementSibling.textContent = show(Number(i.value), i.dataset.unit);
  game.settings.set(MODULE_ID, i.dataset.set, Number(i.value));
}

async function onChange(ev) {
  const i = ev.target;
  if (i.type === "range" || !panel) return;
  if (i.dataset.bar !== undefined) {
    const keys = [...panel.el.querySelectorAll("[data-bar]")].filter(c => c.checked).map(c => c.dataset.bar);
    await panel.bar.setBarKeys(panel.actor, keys);
  } else if (i.dataset.set) {
    const key = i.dataset.set;
    if (key === "secondPlace" && i.value === "moved") return; // where it already is
    await game.settings.set(MODULE_ID, key, i.type === "checkbox" ? i.checked : i.value);
    // The number keys are handed over when Foundry loads, so this one needs a reload.
    if (key === "replaceHotbar" && panel) panel.reload = !panel.reload;
    // Picking a place also brings back a small bar that was dragged somewhere else.
    if (key === "secondPlace") await game.settings.set(MODULE_ID, "secondPosition", {});
  }
  redraw();
}

function openControls() {
  const V2 = foundry.applications?.sidebar?.apps?.ControlsConfig;
  if (V2) return new V2().render({ force: true });
  return new globalThis.KeybindingsConfig().render(true);
}

/** Settings-page entry. Foundry builds and renders this class; it just opens the menu. */
export function menuClass(getBar) {
  return class D20abMenuEntry extends foundry.applications.api.ApplicationV2 {
    render() {
      openMenu({ bar: getBar() });
      return this;
    }
  };
}
