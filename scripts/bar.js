// A bar: one element on the page, rebuilt whenever the character it shows changes. There are two of them,
// the main bar and an optional small second one.
// It is plain HTML (not a Foundry window), so it works the same on Foundry v12, v13 and v14.
import { MODULE_ID, MAX_SLOTS, t, setting, actorKey, currentTokenDoc, escape } from "./constants.js";
import { getAdapter } from "./adapters.js";
import { orbSvg } from "./orb.js";
import { openMenu } from "./menu.js";
import { watch, logNothing } from "./log.js";
import { openMacroMaker, playNothing, runMacro } from "./macromaker.js";

const DRAG_TYPE = "d20ab-slot";

/** Button layouts still on their way to the server, so a second quick drop builds on the first one. */
const pendingSlots = new Map();

export class ActionBar {
  /**
   * @param {object} o
   * @param {string} o.id              id of the bar's element on the page
   * @param {() => object|null} o.target  gives the character this bar shows right now
   * @param {ActionBar} [o.above]      the main bar, when this is the small second bar that sits above it
   */
  constructor({ id = "d20ab", target, above = null }) {
    this.id = id;
    this.target = target;
    this.above = above;
    this.positionKey = above ? "secondPosition" : "position";
    this.el = null;
    this.actor = null;
  }

  /* ---------------- Storage (user flags, so each player keeps their own layout) ---------------- */

  getSlots(actor) {
    const saved = pendingSlots.get(actorKey(actor)) ?? (game.user.getFlag(MODULE_ID, "slots") ?? {})[actorKey(actor)];
    const list = Array.isArray(saved) ? [...saved] : [];
    list.length = Math.max(list.length, MAX_SLOTS);
    return list;
  }

  async setSlots(actor, list) {
    // Flags merge objects, and arrays are replaced whole, which is what we want here.
    const clean = Array.from(list, s => s ?? null);
    while (clean.length && clean[clean.length - 1] === null) clean.pop();
    const key = actorKey(actor);
    pendingSlots.set(key, clean);
    try {
      await game.user.setFlag(MODULE_ID, `slots.${key}`, clean);
    } finally {
      if (pendingSlots.get(key) === clean) pendingSlots.delete(key);
    }
  }

  getBarKeys(actor) {
    const all = game.user.getFlag(MODULE_ID, "bars") ?? {};
    return all[actorKey(actor)] ?? null; // null = automatic choice
  }

  async setBarKeys(actor, keys) {
    await game.user.setFlag(MODULE_ID, `bars.${actorKey(actor)}`, keys);
  }

  /** Back to the automatic choice. Foundry v14 deletes keys with the _del operator; v12/v13 use the "-=" key form. */
  async clearBarKeys(actor) {
    const path = `flags.${MODULE_ID}.bars`;
    const update = globalThis._del !== undefined
      ? { [`${path}.${actorKey(actor)}`]: globalThis._del }
      : { [`${path}.-=${actorKey(actor)}`]: null };
    await game.user.update(update);
  }

  /* ---------------- Rendering ---------------- */

  /** Draws the bar for whoever it should show now, or takes it off the page. main.js decides when. */
  render() {
    const adapter = getAdapter();
    const actor = adapter && setting("enabled") ? this.target() : null;
    this.actor = actor;
    if (!actor) {
      // Nothing to show (for example a GM with no token selected): give the screen back to Foundry's macro bar.
      this.el?.remove();
      this.el = null;
      if (!this.above) document.body.classList.remove("d20ab-replacing");
      return;
    }
    if (!this.el) this.el = this._create();

    this.el.classList.toggle("locked", setting("lockBar"));
    this._applyLayout();
    this._mount();
    this._applyFade();
    this.el.querySelector(".d20ab-portrait").hidden = !setting("showPortrait");
    const img = this.el.querySelector(".d20ab-portrait img");
    img.src = actor.img || actor.prototypeToken?.texture?.src || "icons/svg/mystery-man.svg";
    img.dataset.tooltip = actor.name;
    this.el.querySelector(".d20ab-name").textContent = actor.token?.name ?? actor.name;

    this._renderBars(adapter, actor);
    this._renderSlots(adapter, actor);
  }

  _create() {
    const el = document.createElement("section");
    el.id = this.id;
    el.className = this.above ? "d20ab compact" : "d20ab";
    el.innerHTML = `
      <div class="d20ab-handle" data-tooltip="${escape(t("Ui.handle"))}"><i class="fas fa-grip-lines"></i></div>
      <div class="d20ab-row">
        <div class="d20ab-orb left" hidden></div>
        <div class="d20ab-inner">
          <div class="d20ab-top">
            <div class="d20ab-portrait"><img alt=""></div>
            <div class="d20ab-status">
              <div class="d20ab-name"></div>
              <div class="d20ab-bars"></div>
            </div>
            <a class="d20ab-config" role="button" tabindex="0" aria-label="${escape(t("Ui.configBars"))}" data-tooltip="${escape(t("Ui.configBars"))}"><i class="fas fa-sliders"></i></a>
          </div>
          <div class="d20ab-slots"></div>
        </div>
        <div class="d20ab-orb right" hidden></div>
      </div>`;
    // Where it goes on the page is decided by _mount().

    const config = el.querySelector(".d20ab-config");
    config.addEventListener("click", () => openMenu({ bar: this, anchor: config }));
    config.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      ev.stopPropagation();
      openMenu({ bar: this, anchor: config });
    });
    // While something is dragged over the bar, show it fully even if it is faded.
    el.addEventListener("dragenter", () => el.classList.add("drop-hover"));
    el.addEventListener("dragleave", ev => { if (!el.contains(ev.relatedTarget)) el.classList.remove("drop-hover"); });
    el.addEventListener("drop", () => el.classList.remove("drop-hover"), true);
    el.querySelector(".d20ab-portrait").addEventListener("click", () => this.actor?.sheet?.render(true));
    this._bindHandle(el.querySelector(".d20ab-handle"));
    return el;
  }

  _applyLayout() {
    const el = this.el;
    // The small bar is laid out at its own size instead of being shrunk, so its text and thin lines stay sharp.
    const k = this.above ? setting("secondScale") : 1;
    const size = Math.round(setting("slotSize") * k);
    const count = this.slotCount;
    el.style.setProperty("--d20ab-slot-size", `${size}px`);
    if (this.above) el.style.setProperty("--d20ab-k", String(size / 48));
    el.style.setProperty("--d20ab-per-row", this.above ? count : Math.min(setting("slotsPerRow"), count));
    el.style.setProperty("--d20ab-scale", this.above ? 1 : setting("scale"));
    el.style.setProperty("--d20ab-orb-size", `${setting("orbSize")}px`);
    const pos = setting(this.positionKey) ?? {};
    if (Number.isFinite(pos.left) && Number.isFinite(pos.top)) {
      el.classList.add("placed");
      el.style.left = `${Math.max(0, Math.min(window.innerWidth - 40, pos.left))}px`;
      el.style.top = `${Math.max(0, Math.min(window.innerHeight - 40, pos.top))}px`;
    } else {
      el.classList.remove("placed");
      el.style.left = "";
      el.style.top = "";
    }
  }

  get slotCount() {
    return setting(this.above ? "secondSlots" : "slotCount");
  }

  /** Foundry's macro bar element, or null. ApplicationV2 (v13+) gives an HTMLElement; v12 gives jQuery. */
  _hotbarElement() {
    const el = ui.hotbar?.element;
    if (el instanceof HTMLElement) return el;
    return el?.[0] ?? document.getElementById("hotbar");
  }

  /**
   * Put the bar on the page.
   * - Replacing the macro bar on Foundry v13+: inside the macro bar's own container, in its place. The macro bar
   *   is hidden only while this bar is showing, so it comes back whenever there's no character to show.
   * - Replacing on Foundry v12: fixed at the bottom of the screen with the macro bar hidden.
   * - Not replacing, or moved by hand: fixed on the page, above everything else.
   */
  _mount() {
    const el = this.el;
    if (this.above) return this._mountSecond();
    const replace = setting("replaceHotbar");
    const hotbar = this._hotbarElement();
    const generation = game.release?.generation ?? 12;
    const dock = replace && !el.classList.contains("placed") && generation >= 13 && hotbar?.parentElement
      ? hotbar.parentElement
      : null;

    if (dock) {
      if (el.parentElement !== dock || el.nextElementSibling !== hotbar) dock.insertBefore(el, hotbar);
    } else if (el.parentElement !== document.body) {
      document.body.appendChild(el);
    }
    el.classList.toggle("docked", !!dock);
    document.body.classList.toggle("d20ab-replacing", !!replace);
  }

  /** The second bar rides on top of the main bar, unless it was moved by hand or the main bar isn't showing. */
  _mountSecond() {
    const el = this.el;
    const host = !el.classList.contains("placed") ? this.above.el : null;
    const parent = host ?? document.body;
    if (el.parentElement !== parent) parent.appendChild(el);
    el.classList.toggle("riding", !!host);
    // Line it up with the frame of the main bar, not with the spheres at its ends.
    const side = setting("secondPlace") === "side";
    el.classList.toggle("side", !!host && side);
    host?.classList.toggle("d20ab-has-side", side);
    if (host) {
      const inner = host.querySelector(".d20ab-inner");
      el.style.left = `${inner.offsetLeft + (side ? 0 : inner.offsetWidth / 2)}px`;
    }
  }

  /**
   * "foundry": the same faded-ui class Foundry's own interface uses, so it fades exactly when Foundry's does.
   * "hover": this bar's own fade, for any Foundry version and for a bar moved off the macro bar's spot.
   */
  _applyFade() {
    const mode = setting("fadeMode");
    const own = !this.el.classList.contains("riding"); // a second bar on top of the main one fades along with it
    this.el.classList.toggle("faded-ui", own && mode === "foundry");
    this.el.classList.toggle("d20ab-fade-hover", own && mode === "hover");
    this.el.style.setProperty("--d20ab-fade-opacity", String(setting("fadeOpacity")));
  }

  /** What shows until the player picks: health and every set of spells. The small bar only has room for the first two. */
  autoBars(all) {
    const bars = all.filter(b => b.kind !== "resource");
    return this.above ? bars.slice(0, 2) : bars;
  }

  _renderBars(adapter, actor) {
    const container = this.el.querySelector(".d20ab-bars");
    const all = adapter.bars(actor);
    const chosen = this.getBarKeys(actor);
    const bars = chosen ? chosen.map(k => all.find(b => b.key === k)).filter(Boolean) : this.autoBars(all);

    const tooltip = b => {
      const tip = [`<strong>${escape(b.label)}</strong>`, `${b.value} / ${b.max}`];
      if (b.temp) tip.push(t("Bar.tempTip", { n: b.temp }));
      if (b.nonlethal) tip.push(t("Bar.nlTip", { n: b.nonlethal }));
      if (b.detail) tip.push(b.detail);
      return tip.join("<br>");
    };

    // The small second bar always uses straight bars.
    const useOrbs = !this.above && setting("showOrbs");
    // Spheres: the first health bar goes on the left and the first spell bar on the right. The rest stay straight.
    const left = useOrbs ? bars.find(b => b.kind === "hp") : null;
    const right = useOrbs ? bars.find(b => b.kind === "spell") : null;
    this._renderOrb("left", left, "orbHealth", "#c4281f", tooltip);
    this._renderOrb("right", right, "orbMana", "#2558c6", tooltip);

    container.innerHTML = bars.filter(b => b !== left && b !== right).map(b => {
      const max = Math.max(b.max, 1);
      const pct = v => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
      let text = `${b.value} / ${b.max}`;
      if (b.temp) text += ` <span class="temp">+${b.temp}</span>`;
      if (b.nonlethal) text += ` <span class="nl">(${b.nonlethal} NL)</span>`;
      return `
        <div class="d20ab-bar kind-${b.kind}${b.value <= 0 ? " empty" : ""}" data-key="${escape(b.key)}" data-tooltip="${escape(tooltip(b))}">
          <div class="fill" style="width:${pct(b.value)}"></div>
          ${b.temp ? `<div class="fill temp" style="width:${pct(b.temp)}"></div>` : ""}
          ${b.nonlethal ? `<div class="fill nonlethal" style="width:${pct(b.nonlethal)}"></div>` : ""}
          <div class="label"><span class="name">${escape(b.label)}</span><span class="nums">${text}</span></div>
        </div>`;
    }).join("");
  }

  /** One glass sphere, or nothing if there is no bar for that side. */
  _renderOrb(side, b, fillKey, color, tooltip) {
    const el = this.el.querySelector(`.d20ab-orb.${side}`);
    el.hidden = !b;
    if (!b) {
      el.innerHTML = "";
      return;
    }
    el.classList.toggle("empty", b.value <= 0);
    el.dataset.key = b.key;
    el.dataset.tooltip = tooltip(b);
    const art = { back: setting("orbBack"), fill: setting(fillKey), glass: setting("orbGlass"), ring: setting("orbRing") };
    el.innerHTML = `
      ${orbSvg({ uid: `${this.id}-orb-${side}`, value: b.value, max: b.max, temp: b.temp, nonlethal: b.nonlethal, color, art })}
      <div class="orb-label"><b>${b.value}</b><span>/ ${b.max}</span>${b.temp ? `<span class="temp">+${b.temp}</span>` : ""}${b.nonlethal ? `<span class="nl">${b.nonlethal} NL</span>` : ""}</div>`;
  }

  _renderSlots(adapter, actor) {
    const container = this.el.querySelector(".d20ab-slots");
    const slots = this.getSlots(actor);
    const count = this.slotCount;
    // Label each button with the key actually bound to it under Configure Controls (blank if none).
    const keyLabels = Array.from({ length: count }, (_, i) => {
      const bind = game.keybindings.get(MODULE_ID, `${this.above ? "second" : "slot"}${i + 1}`)?.[0];
      if (!bind?.key) return "";
      const mods = (bind.modifiers ?? []).map(m => m[0]).join("");
      return (mods ? `${mods}+` : "") + bind.key.replace(/^(Digit|Key|Numpad)/, "");
    });
    const parts = [];
    for (let i = 0; i < count; i++) {
      const info = adapter.describe(actor, slots[i]);
      const cls = ["d20ab-slot"];
      if (!info) cls.push("empty");
      if (info?.missing) cls.push("missing");
      if (info?.active) cls.push("active");
      if (info?.charges && info.charges.value <= 0) cls.push("spent");
      const charges = info?.charges ? `<span class="charges">${info.charges.value}${info.charges.max != null && info.charges.max !== info.charges.value ? `/${info.charges.max}` : ""}</span>` : "";
      const num = setting("showNumbers") && keyLabels[i] ? `<span class="key">${escape(keyLabels[i])}</span>` : "";
      parts.push(`
        <div class="${cls.join(" ")}" data-index="${i}" ${info ? `data-tooltip="${escape(info.name)}"` : ""} draggable="${info && !setting("lockBar") ? "true" : "false"}">
          ${info ? `<img src="${escape(info.img)}" alt="">` : ""}
          ${charges}${num}
        </div>`);
    }
    container.innerHTML = parts.join("");

    for (const el of container.querySelectorAll(".d20ab-slot")) {
      const index = Number(el.dataset.index);
      el.addEventListener("click", ev => this.useSlot(index, ev));
      el.addEventListener("contextmenu", ev => { ev.preventDefault(); this._menu(index, ev); });
      el.addEventListener("dragstart", ev => {
        const slot = this.getSlots(actor)[index];
        if (!slot) return ev.preventDefault();
        ev.dataTransfer.setData("text/plain", JSON.stringify({ type: DRAG_TYPE, from: index, actor: actorKey(actor) }));
      });
      el.addEventListener("dragover", ev => { ev.preventDefault(); el.classList.add("over"); });
      el.addEventListener("dragleave", () => el.classList.remove("over"));
      el.addEventListener("drop", ev => { el.classList.remove("over"); this._onDrop(index, ev); });
    }
  }

  /* ---------------- Actions ---------------- */

  async useSlot(index, ev) {
    const actor = this.actor;
    const adapter = getAdapter();
    if (!actor || !adapter) return;
    const slot = this.getSlots(actor)[index];
    if (!slot) return;
    const ctx = this._context(actor, slot, index);
    return watch(ctx, async () => {
      // A macro made for this button. If it was deleted since, the button goes back to what it was.
      const macro = slot.macro ? await fromUuid(slot.macro) : null;
      if (macro) {
        ctx.macro = macro.name;
        return runMacro(macro, { actor, token: currentTokenDoc(actor), item: actor.items.get(slot.itemId) });
      }
      const item = adapter.nothingToUse(actor, slot);
      if (!item) return adapter.use(actor, slot, ev ?? null);
      logNothing(ctx, item);
      return setting("emptyUse") === "macro" ? this._makeMacro(actor, slot, index, item) : playNothing();
    });
  }

  /** How the error log names a button. */
  _context(actor, slot, index) {
    let name = "";
    try { name = getAdapter()?.describe(actor, slot)?.name ?? ""; } catch (err) { /* the log can do without it */ }
    const which = t(this.above ? "Log.smallButton" : "Log.mainButton", { n: index + 1 });
    return { button: name ? `${which}: ${name}` : which, actor: actor.token?.name ?? actor.name, macro: slot?.kind === "macro" ? name : null };
  }

  _makeMacro(actor, slot, index, item) {
    return openMacroMaker({
      item,
      ctx: this._context(actor, slot, index),
      assign: uuid => {
        // The window may have been open for a while: only touch the button if it still holds the same feature.
        const slots = this.getSlots(actor);
        if (slots[index]?.itemId !== slot.itemId) return;
        slots[index] = { ...slots[index], macro: uuid };
        return this.setSlots(actor, slots);
      },
    });
  }

  async _onDrop(index, ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const actor = this.actor;
    if (!actor) return;
    return watch(this._context(actor, null, index), () => this._drop(actor, index, ev));
  }

  async _drop(actor, index, ev) {
    let data;
    try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }

    const slots = this.getSlots(actor);
    if (data?.type === DRAG_TYPE) {
      if (setting("lockBar")) return;
      // Dragged over from the other bar: that button belongs to someone else.
      if (data.actor !== actorKey(actor)) return ui.notifications.warn(t("Warn.notOwnItem"));
      const from = Number(data.from);
      if (from === index) return;
      [slots[from], slots[index]] = [slots[index], slots[from]];
      return this.setSlots(actor, slots);
    }

    const slot = getAdapter()?.slotFromDrop(actor, data);
    if (!slot) return ui.notifications.warn(t("Warn.cantHold"));
    if (slot.error) return ui.notifications.warn(slot.error);
    slots[index] = slot;
    return this.setSlots(actor, slots);
  }

  async clearSlot(index) {
    const slots = this.getSlots(this.actor);
    slots[index] = null;
    return this.setSlots(this.actor, slots);
  }

  /** Small right-click menu: open sheet, post to chat, clear. */
  _menu(index, ev) {
    document.getElementById("d20ab-menu")?.remove();
    const actor = this.actor;
    const slot = this.getSlots(actor)[index];
    if (!slot) return;
    const adapter = getAdapter();
    const items = [["open", "fa-file-lines", t("Menu.open")]];
    if (slot.kind === "item") items.push(["chat", "fa-comment", t("Menu.chat")]);
    if (slot.macro) items.push(["macro", "fa-code", t("Menu.editMacro")], ["unmacro", "fa-link-slash", t("Menu.dropMacro")]);
    else if (adapter.nothingToUse(actor, slot)) items.push(["make", "fa-code", t("Menu.makeMacro")]);
    if (!setting("lockBar")) items.push(["clear", "fa-trash", t("Menu.clear")]);

    const menu = document.createElement("nav");
    menu.id = "d20ab-menu";
    menu.innerHTML = items.map(([a, icon, label]) => `<a data-act="${a}"><i class="fas ${icon}"></i> ${escape(label)}</a>`).join("");
    menu.style.left = `${ev.clientX}px`;
    menu.style.top = `${ev.clientY}px`;
    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    if (rect.bottom > window.innerHeight) menu.style.top = `${ev.clientY - rect.height}px`;

    const close = () => { menu.remove(); document.removeEventListener("pointerdown", outside, true); };
    const outside = e => { if (!menu.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener("pointerdown", outside, true), 0);
    menu.addEventListener("click", async e => {
      const act = e.target.closest("a")?.dataset.act;
      close();
      if (!act) return;
      watch(this._context(actor, slot, index), async () => {
        if (act === "open") return adapter.openSheet(actor, slot);
        if (act === "chat") return adapter.toChat(actor, slot);
        if (act === "clear") return this.clearSlot(index);
        if (act === "make") return this._makeMacro(actor, slot, index, actor.items.get(slot.itemId));
        const macro = act === "macro" ? await fromUuid(slot.macro) : null;
        if (macro) return macro.sheet.render(true);
        // "Stop using the macro", or its macro was deleted: the button keeps its feature. The macro itself stays.
        const slots = this.getSlots(actor);
        const { macro: gone, ...rest } = slots[index] ?? {};
        slots[index] = rest;
        return this.setSlots(actor, slots);
      });
    });
  }

  /* ---------------- Moving the bar ---------------- */

  _bindHandle(handle) {
    handle.addEventListener("pointerdown", ev => {
      if (setting("lockBar") || ev.button !== 0) return;
      ev.preventDefault();
      const el = this.el;
      const rect = el.getBoundingClientRect();
      // Moving a docked bar takes it out of the macro bar's spot; "Reset bar position" puts it back.
      if (el.classList.contains("docked") || el.classList.contains("riding")) {
        el.classList.remove("docked", "riding", "side");
        document.body.appendChild(el);
        el.style.left = `${rect.left}px`;
        el.style.top = `${rect.top}px`;
      }
      const dx = ev.clientX - rect.left, dy = ev.clientY - rect.top;
      el.classList.add("placed", "dragging");
      const move = e => {
        el.style.left = `${e.clientX - dx}px`;
        el.style.top = `${e.clientY - dy}px`;
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        el.classList.remove("dragging");
        const r = el.getBoundingClientRect();
        game.settings.set(MODULE_ID, this.positionKey, { left: Math.round(r.left), top: Math.round(r.top) });
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
  }
}
