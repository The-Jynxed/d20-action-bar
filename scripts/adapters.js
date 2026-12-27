// System adapters: everything that depends on how a game system stores its data lives here.
// PF1 is written against the PF1 v11.11 source (Foundry v12/v13) and the PF1 v12.0 source (Foundry v14).
// D35E (D&D 3.5) is best-effort and untested.
import { t, currentTokenDoc } from "./constants.js";

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** PF1 v12 moved spellbooks into "spellcasting" items and most item and actor calls under .system. */
const isPF1v12 = () => game.system.id === "pf1" && foundry.utils.isNewerVersion(game.system.version, "11.999");

/** PF1 v12: the spellcasting item for a profile id. */
const spellProfile = (actor, id) => actor?.itemTypes?.spellcasting?.find(sc => sc.system?.identifier === id);
const ORDINAL = ["0", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];

/* ------------------------------------------------------------------ */
/*  Shared pieces (PF1 and D35E share most of their data layout)       */
/* ------------------------------------------------------------------ */

function hpBar(attr, key = "hp", label = t("Bar.hp")) {
  const hp = attr?.[key];
  if (!hp) return null;
  return {
    key,
    kind: "hp",
    label,
    value: num(hp.value),
    max: num(hp.max),
    temp: num(hp.temp),
    nonlethal: num(hp.nonlethal),
  };
}

function spontaneousTotals(book) {
  let value = 0, max = 0;
  const lines = [];
  for (let lvl = 1; lvl <= 9; lvl++) {
    const L = book.spells?.[`spell${lvl}`];
    const m = num(L?.max);
    if (m <= 0) continue;
    const v = Math.min(num(L?.value), m);
    value += v; max += m;
    lines.push(`${ORDINAL[lvl]}: ${v} / ${m}`);
  }
  return { value, max, lines };
}

function resourceBars(actor) {
  const out = [];
  for (const [tag, res] of Object.entries(actor.system?.resources ?? {})) {
    const max = num(res?.max);
    if (!(max > 0) || !Number.isFinite(max)) continue;
    const item = res?.item ?? actor.items.get(res?._id ?? res?.id);
    out.push({ key: `res:${tag}`, kind: "resource", label: item?.name ?? tag, value: num(res.value), max, img: item?.img });
  }
  return out;
}

/** Generic "is this item usable right now" data for the slot overlay. */
function chargeInfo(item) {
  try {
    const sys = item.system ?? {};
    const charged = typeof sys.isCharged === "boolean" ? sys.isCharged
      : typeof item.isCharged === "boolean" ? item.isCharged : !!sys.uses?.per;
    if (!charged) return null;
    const value = sys.charges ?? item.charges ?? sys.uses?.value;
    const max = sys.maxCharges ?? item.maxCharges ?? sys.uses?.max;
    if (!Number.isFinite(value)) return null;
    return { value, max: Number.isFinite(max) ? max : null };
  } catch (err) {
    return null;
  }
}

/**
 * Attack drops. PF1 v11 sent { attack: "melee" | "ranged" }.
 * PF1 v12 sends { attack: "attack" | "cmb", range: "melee" | "ranged" }.
 */
const attackKind = d => ({
  ranged: (d.range ?? d.attack) === "ranged",
  maneuver: d.attack === "cmb",
});
const attackLabel = d => {
  const k = attackKind(d);
  return t(k.maneuver ? "Misc.cmb" : k.ranged ? "Misc.ranged" : "Misc.melee");
};

/** Spellcasting drops: PF1 v12 sends profileId (a spellcasting item); PF1 v11 sent bookId. */
const bookName = (a, d) => (d.profileId ? spellProfile(a, d.profileId)?.name : null) ?? d.profileId ?? d.bookId;

/** Shared drop types from PF1-style sheets: skills, saves, BAB, CMB and so on. */
const MISC = {
  skill: { img: "icons/svg/book.svg", label: (d, a) => t("Misc.skill", { id: a?.getSkillInfo?.(d.skill)?.fullName ?? d.skill }), run: (a, d) => a.rollSkill?.(d.skill) },
  save: { img: "icons/svg/shield.svg", label: d => t("Misc.save", { id: globalThis.pf1?.config?.savingThrows?.[d.save] ?? d.save }), run: (a, d) => a.rollSavingThrow?.(d.save) },
  abilityScore: {
    img: "icons/svg/d20-grey.svg",
    label: d => t("Misc.ability", { id: globalThis.pf1?.config?.abilities?.[d.ability] ?? d.ability }),
    run: (a, d) => (a.system?.rollAbility ? a.system.rollAbility(d.ability) : a.rollAbilityTest?.(d.ability)),
  },
  bab: { img: "icons/svg/sword.svg", label: () => t("Misc.bab"), run: a => (a.system?.rollBAB ? a.system.rollBAB() : a.rollBAB?.()) },
  cmb: { img: "icons/svg/combat.svg", label: () => t("Misc.cmb"), run: a => (a.rollCMB ? a.rollCMB() : a.rollAttack?.({ maneuver: true })) },
  attack: { img: "icons/svg/sword.svg", label: d => attackLabel(d), run: (a, d) => a.rollAttack?.(attackKind(d)) },
  initiative: { img: "icons/svg/clockwork.svg", label: () => t("Misc.initiative"), run: a => a.rollInitiative?.({ createCombatants: true }) },
  defenses: { img: "icons/svg/shield.svg", label: () => t("Misc.defenses"), run: a => a.displayDefenseCard?.() ?? a.displayDefenses?.() },
  concentration: {
    img: "icons/svg/aura.svg",
    label: (d, a) => t("Misc.concentration", { id: bookName(a, d) }),
    run: (a, d) => (d.profileId ? spellProfile(a, d.profileId)?.system?.rollConcentration() : a.rollConcentration?.(d.bookId)),
  },
  cl: {
    img: "icons/svg/daze.svg",
    label: (d, a) => t("Misc.cl", { id: bookName(a, d) }),
    run: (a, d) => (d.profileId ? spellProfile(a, d.profileId)?.system?.rollCasterLevel() : a.rollCL?.(d.bookId)),
  },
};

const base = {
  /** Turn a drop's data into what a slot stores. Returns null for things the bar can't hold. */
  slotFromDrop(actor, data) {
    if (!data?.type) return null;
    if (data.type === "Item") {
      const item = data.uuid ? fromUuidSync(data.uuid) : null;
      if (!item) return null;
      if (item.parent?.id !== actor.id) return { error: t("Warn.notOwnItem") };
      return { kind: "item", itemId: item.id };
    }
    if (data.type === "pf1Action" || data.type === "Action") {
      let action = null;
      try { action = data.uuid ? fromUuidSync(data.uuid) : null; } catch (err) { /* not resolvable by uuid */ }
      let item = action?.item ?? action?.parent;
      // If the action's uuid doesn't resolve, take its item from the uuid's parent path and the action from its id.
      if (!item && data.uuid && data.actionId) {
        try { item = fromUuidSync(data.uuid.split(".").slice(0, -2).join(".")); } catch (err) { /* ignore */ }
        action = item?.actions?.get?.(data.actionId) ?? null;
      }
      if (!action || !item) return null;
      if (item.parent?.id !== actor.id) return { error: t("Warn.notOwnItem") };
      return { kind: "action", itemId: item.id, actionId: action.id };
    }
    if (data.type === "Macro") return data.uuid ? { kind: "macro", uuid: data.uuid } : null;
    if (MISC[data.type]) {
      const { type, uuid, ...rest } = data;
      return { kind: "misc", misc: type, data: rest };
    }
    return null;
  },

  /** What a slot looks like right now: icon, name, charges, active state. */
  describe(actor, slot) {
    if (!slot) return null;
    if (slot.kind === "item" || slot.kind === "action") {
      const item = actor.items.get(slot.itemId);
      if (!item) return { missing: true, name: t("Slot.missing"), img: "icons/svg/hazard.svg" };
      const action = slot.kind === "action" ? item.actions?.get?.(slot.actionId) : null;
      return {
        name: action ? `${action.name} (${item.name})` : item.name,
        img: action?.img || item.img,
        charges: chargeInfo(item),
        active: this.isToggle(item) ? this.isActive(item) : false,
        toggle: this.isToggle(item),
      };
    }
    if (slot.kind === "macro") {
      const macro = fromUuidSync(slot.uuid);
      return macro ? { name: macro.name, img: macro.img } : { missing: true, name: t("Slot.missing"), img: "icons/svg/hazard.svg" };
    }
    if (slot.kind === "misc") {
      const m = MISC[slot.misc];
      let name;
      try { name = m?.label(slot.data ?? {}, actor); } catch (err) { name = slot.misc; }
      return m ? { name, img: m.img } : null;
    }
    return null;
  },

  /** The item behind a slot when the system would refuse to use it because there is nothing on it to use, else null. */
  nothingToUse() {
    return null;
  },

  async use(actor, slot, ev) {
    if (slot.kind === "macro") {
      const macro = await fromUuid(slot.uuid);
      return macro?.execute({ actor, token: currentTokenDoc(actor)?.object });
    }
    if (slot.kind === "misc") return MISC[slot.misc]?.run(actor, slot.data ?? {});
    const item = actor.items.get(slot.itemId);
    if (!item) return ui.notifications.warn(t("Warn.missing"));
    if (slot.kind === "action") {
      const action = item.actions?.get?.(slot.actionId);
      if (action?.use) return action.use({ ev, token: currentTokenDoc(actor) });
      return item.use?.({ actionId: slot.actionId, ev, token: currentTokenDoc(actor) });
    }
    if (this.isToggle(item)) return this.setActive(item, !this.isActive(item));
    return this.useItem(actor, item, ev);
  },

  openSheet(actor, slot) {
    if (slot.kind === "macro") return fromUuidSync(slot.uuid)?.sheet?.render(true);
    if (slot.kind === "misc") return actor.sheet?.render(true);
    return actor.items.get(slot.itemId)?.sheet?.render(true);
  },

  async toChat(actor, slot) {
    const item = actor.items.get(slot.itemId);
    // PF1 v12 moved displayCard to item.system (the item-level one is deprecated).
    if (typeof item?.system?.displayCard === "function") return item.system.displayCard({}, { token: currentTokenDoc(actor) });
    if (item?.displayCard) return item.displayCard({}, { token: currentTokenDoc(actor) });
    if (item?.roll) return item.roll();
  },

  resourceBars,
};

/* ------------------------------------------------------------------ */
/*  Pathfinder 1e                                                      */
/* ------------------------------------------------------------------ */

const pf1Adapter = {
  ...base,
  id: "pf1",

  bars(actor) {
    const attr = actor.system?.attributes ?? {};
    const out = [];
    let woundsVigor = false;
    try {
      woundsVigor = !!game.settings.get("pf1", "healthConfig")?.getActorConfig?.(actor)?.rules?.useWoundsAndVigor;
    } catch (err) { /* older PF1: no health config */ }

    if (woundsVigor) {
      const v = hpBar(attr, "vigor", t("Bar.vigor"));
      if (v) out.push(v);
      const w = hpBar(attr, "wounds", t("Bar.wounds"));
      if (w) { w.temp = 0; w.nonlethal = 0; out.push(w); }
    } else {
      const hp = hpBar(attr);
      if (hp) out.push(hp);
    }

    if (isPF1v12()) return out.concat(this.spellBarsV12(actor), this.resourceBars(actor));

    for (const [bookId, book] of Object.entries(attr.spells?.spellbooks ?? {})) {
      if (!book?.inUse) continue;
      const label = book.label || book.name || bookId;
      if (book.spellPoints?.useSystem) {
        out.push({ key: `spell:${bookId}`, kind: "spell", label: t("Bar.spellPoints", { book: label }), value: num(book.spellPoints.value), max: num(book.spellPoints.max) });
        continue;
      }
      if (book.spontaneous) {
        const s = spontaneousTotals(book);
        if (s.max > 0) out.push({ key: `spell:${bookId}`, kind: "spell", label: t("Bar.spells", { book: label }), value: s.value, max: s.max, detail: s.lines.join("<br>") });
        continue;
      }
      // Prepared: what's left is on each prepared spell item.
      let value = 0, max = 0;
      const perLevel = {};
      for (const spell of actor.itemTypes?.spell ?? []) {
        const s = spell.system ?? {};
        if (s.spellbook !== bookId || !(s.level > 0) || s.atWill) continue;
        const pm = num(s.preparation?.max);
        if (pm <= 0) continue;
        const pv = Math.min(num(s.preparation?.value), pm);
        value += pv; max += pm;
        perLevel[s.level] ??= [0, 0];
        perLevel[s.level][0] += pv; perLevel[s.level][1] += pm;
      }
      if (max > 0) {
        const detail = Object.entries(perLevel).map(([l, [v, m]]) => `${ORDINAL[l]}: ${v} / ${m}`).join("<br>");
        out.push({ key: `spell:${bookId}`, kind: "spell", label: t("Bar.spells", { book: label }), value, max, detail });
      }
    }

    return out.concat(this.resourceBars(actor));
  },

  /**
   * PF1 v12: each spellcasting item is one bar.
   * - Spell points: the item's spellPoints value / max.
   * - Spontaneous (and hybrid, like the arcanist): levels[n].value is casts left, levels[n].casts.max the daily casts.
   * - Prepared: what's left is on each prepared spell item (preparation.value / max), as before.
   */
  spellBarsV12(actor) {
    const out = [];
    for (const profile of actor.itemTypes?.spellcasting ?? []) {
      const sc = profile.system ?? {};
      const key = `spell:${sc.identifier ?? profile.id}`;
      const label = profile.name;
      if (sc.spellPoints?.enabled) {
        out.push({ key, kind: "spell", label: t("Bar.spellPoints", { book: label }), value: num(sc.spellPoints.value), max: num(sc.spellPoints.max) });
        continue;
      }
      let value = 0, max = 0;
      const lines = [];
      if (sc.spontaneous) {
        for (let lvl = 1; lvl <= 9; lvl++) {
          const L = sc.levels?.[lvl];
          const m = L?.casts?.max;
          if (!L || L.invalid || !Number.isFinite(m) || m <= 0) continue;
          const v = Math.min(num(L.value), m);
          value += v; max += m;
          lines.push(`${ORDINAL[lvl]}: ${v} / ${m}`);
        }
      } else {
        const perLevel = {};
        for (const spell of actor.itemTypes?.spell ?? []) {
          const s = spell.system ?? {};
          if (s.profile !== sc.identifier || !(s.level > 0) || s.atWill) continue;
          const pm = num(s.preparation?.max);
          if (pm <= 0) continue;
          const pv = Math.min(num(s.preparation?.value), pm);
          value += pv; max += pm;
          perLevel[s.level] ??= [0, 0];
          perLevel[s.level][0] += pv; perLevel[s.level][1] += pm;
        }
        for (const [l, [v, m]] of Object.entries(perLevel)) lines.push(`${ORDINAL[l]}: ${v} / ${m}`);
      }
      if (max > 0) out.push({ key, kind: "spell", label: t("Bar.spells", { book: label }), value, max, detail: lines.join("<br>") });
    }
    return out;
  },

  isToggle(item) {
    return item.type === "buff";
  },
  isActive(item) {
    const sys = item.system ?? {};
    // PF1 v12: activeState is the toggle itself; isActive also folds in things like charges.
    if (typeof sys.activeState === "boolean") return sys.activeState;
    if (typeof sys.isActive === "boolean") return sys.isActive;
    return typeof item.isActive === "boolean" ? item.isActive : !!sys.active;
  },
  setActive(item, state) {
    if (typeof item.system?.setActive === "function") return item.system.setActive(state);
    if (item.setActive) return item.setActive(state);
    return item.update({ "system.active": state });
  },
  /** Same test as PF1's own Item.use(): some item types bring their own system.use, the rest need an action. */
  nothingToUse(actor, slot) {
    if (slot.kind !== "item" && slot.kind !== "action") return null;
    const item = actor.items.get(slot.itemId);
    if (!item?.actions || item.actions.size > 0) return null;
    if (slot.kind === "item" && this.isToggle(item)) return null;
    return typeof item.system?.use === "function" ? null : item;
  },
  useItem(actor, item, ev) {
    return item.use({ ev, token: currentTokenDoc(actor) });
  },
};

/* ------------------------------------------------------------------ */
/*  D&D 3.5 (D35E system) - UNTESTED, written from a 2022 copy of its code */
/* ------------------------------------------------------------------ */

const d35eAdapter = {
  ...base,
  id: "D35E",

  bars(actor) {
    const attr = actor.system?.attributes ?? {};
    const out = [];
    const hp = hpBar(attr);
    if (hp) out.push(hp);

    for (const [bookId, book] of Object.entries(attr.spells?.spellbooks ?? {})) {
      if (!book) continue;
      const label = book.name || bookId;
      if (book.usePowerPoints) {
        const max = num(book.powerPointsTotal);
        if (max > 0) out.push({ key: `spell:${bookId}`, kind: "spell", label: t("Bar.powerPoints", { book: label }), value: num(book.powerPoints), max });
        continue;
      }
      const s = spontaneousTotals(book);
      if (s.max > 0) out.push({ key: `spell:${bookId}`, kind: "spell", label: t("Bar.spells", { book: label }), value: s.value, max: s.max, detail: s.lines.join("<br>") });
    }
    return out.concat(this.resourceBars(actor));
  },

  isToggle(item) {
    return item.type === "buff";
  },
  isActive(item) {
    return !!item.system?.active;
  },
  setActive(item, state) {
    return item.update({ "system.active": state });
  },
  useItem(actor, item, ev) {
    if (typeof item.use === "function") return item.use({ ev, skipDialog: false });
    if (typeof item.roll === "function") return item.roll();
    return item.sheet?.render(true);
  },
};

export function getAdapter() {
  if (game.system.id === "pf1") return pf1Adapter;
  if (game.system.id === "D35E") return d35eAdapter;
  return null;
}
