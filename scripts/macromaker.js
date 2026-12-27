// A button for a feature with nothing to use: a short sound, or a window that makes a macro for it.
import { t, escape } from "./constants.js";
import { watch } from "./log.js";

/** Foundry's own "locked" sound, at the player's Interface volume, for this player only. */
export function playNothing() {
  const Audio = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  return Audio?.play({ src: CONFIG.sounds?.lock ?? "sounds/lock.wav", volume: 0.8, autoplay: true, loop: false, channel: "interface" }, false);
}

const MacroClass = () => globalThis.getDocumentClass("Macro");
export const canMakeMacro = () => MacroClass().canUserCreate?.(game.user) ?? true;
const canScript = () => game.user.can("MACRO_SCRIPT");

/** What the window starts with. Both do something sensible as they are. */
const COMMANDS = {
  script: item => [
    `// ${t("Macro.comment")}`,
    `const feature = scope.item ?? await fromUuid("${item.uuid}");`,
    "const card = feature.system.displayCard ? feature.system : feature;",
    "return card.displayCard({}, { token: token?.document });",
  ].join("\n"),
  chat: item => `/em ${t("Macro.emote", { name: item.name })}`,
};

let WindowClass = null;

function macroWindowClass() {
  return WindowClass ??= class D20abMacroWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "d20ab-macro",
      classes: ["d20ab-macro"],
      window: { title: "D20AB.Macro.title", icon: "fas fa-code", resizable: true },
      position: { width: 480, height: "auto" },
    };

    async _renderHTML() {
      const { item } = this.job;
      const type = canScript() ? "script" : "chat";
      const option = (value, off) => `<option value="${value}" ${value === type ? "selected" : ""} ${off ? "disabled" : ""}>${escape(t(`Macro.types.${value}`))}</option>`;
      return `
        <p class="note">${escape(t("Macro.intro", { name: item.name }))}</p>
        <label><span>${escape(t("Macro.name"))}</span><input type="text" name="name" value="${escape(item.name)}"></label>
        <label><span>${escape(t("Macro.type"))}</span><select name="type">${option("script", !canScript())}${option("chat")}</select></label>
        ${canScript() ? "" : `<p class="note">${escape(t("Macro.noScripts"))}</p>`}
        <label class="tall"><span>${escape(t("Macro.command"))}</span><textarea name="command" rows="7" spellcheck="false">${escape(COMMANDS[type](item))}</textarea></label>
        <p class="note">${escape(t("Macro.asIs"))}</p>
        <footer>
          <button type="button" data-act="make"><i class="fas fa-check"></i> ${escape(t("Macro.make"))}</button>
          <button type="button" data-act="cancel">${escape(t("Macro.cancel"))}</button>
        </footer>`;
    }

    _replaceHTML(html, content) {
      content.innerHTML = html;
      if (content.dataset.wired) return;
      content.dataset.wired = "1";
      content.addEventListener("click", ev => {
        const act = ev.target.closest("button[data-act]")?.dataset.act;
        if (act === "make") this._make(content);
        else if (act === "cancel") this.close();
      });
      content.addEventListener("change", ev => {
        if (ev.target.name !== "type") return;
        // Swap the starting text along with the type, unless the player already wrote their own.
        const box = content.querySelector("[name=command]");
        if (Object.values(COMMANDS).some(c => c(this.job.item) === box.value)) box.value = COMMANDS[ev.target.value](this.job.item);
      });
    }

    async _make(content) {
      if (this.busy) return; // a double click must not make two
      this.busy = true;
      const { item, ctx, assign } = this.job;
      const value = name => content.querySelector(`[name=${name}]`).value;
      try {
        await watch(ctx, async () => {
          const macro = await MacroClass().create({
            name: value("name").trim() || item.name,
            type: value("type"),
            command: value("command"),
            img: item.img,
          });
          if (!macro) return;
          await assign(macro.uuid);
          this.close();
        });
      } finally {
        this.busy = false;
      }
    }
  };
}

/**
 * @param {object} job
 * @param {Item} job.item          the feature
 * @param {object} job.ctx         how the error log names the button
 * @param {Function} job.assign    gives the finished macro's uuid to the button
 */
export async function openMacroMaker(job) {
  if (!canMakeMacro()) {
    playNothing();
    return ui.notifications.info(t("Macro.notAllowed"));
  }
  const open = foundry.applications.instances?.get("d20ab-macro");
  if (open?.job.item === job.item) return open.bringToFront?.();
  await open?.close();
  const win = new (macroWindowClass())();
  win.job = job;
  return win.render({ force: true });
}

/** Runs a button's macro as the character on that bar, the pet bar included. */
export function runMacro(macro, { actor, token, item }) {
  const speaker = globalThis.getDocumentClass("ChatMessage").getSpeaker({ actor, token });
  return macro.execute({ speaker, actor, token: token?.object, item });
}
