// The error log window. log.js keeps the entries; this only shows them.
import { t, escape } from "./constants.js";
import { logEntries, clearLog, saveLog, onLogChange } from "./log.js";

let WindowClass = null;

const line = (key, value) => (value ? `<dt>${escape(t(`Log.${key}`))}</dt><dd>${escape(value)}</dd>` : "");

function entry(e) {
  return `
    <li>
      <header><strong>${escape(e.button)}</strong><time>${escape(new Date(e.time).toLocaleString())}${e.count > 1 ? ` (${escape(t("Log.times", { n: e.count }))})` : ""}</time></header>
      <dl>${line("actor", e.actor)}${line("what", e.what)}${line("hint", e.hint)}${line("source", e.from)}</dl>
      <details><summary>${escape(t("Log.tech"))}</summary><pre>${escape(e.tech)}</pre></details>
    </li>`;
}

/** Built on first use, because Foundry's classes only exist once it has started. */
function logWindowClass() {
  return WindowClass ??= class D20abLogWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "d20ab-log",
      classes: ["d20ab-log"],
      window: { title: "D20AB.Log.title", icon: "fas fa-triangle-exclamation", resizable: true },
      position: { width: 560, height: 520 },
    };

    async _renderHTML() {
      const list = logEntries();
      const off = list.length ? "" : "disabled";
      return `
        <p class="note">${escape(t(list.length ? "Log.intro" : "Log.empty"))}</p>
        <ol>${list.map(entry).join("")}</ol>
        <footer>
          <button type="button" data-act="save" ${off}><i class="fas fa-download"></i> ${escape(t("Log.save"))}</button>
          <button type="button" data-act="clear" ${off}><i class="fas fa-trash"></i> ${escape(t("Log.clear"))}</button>
        </footer>`;
    }

    _replaceHTML(html, content) {
      content.innerHTML = html;
      if (content.dataset.wired) return;
      content.dataset.wired = "1";
      content.addEventListener("click", ev => {
        const act = ev.target.closest("button[data-act]")?.dataset.act;
        if (act === "save") saveLog();
        else if (act === "clear") clearLog();
      });
    }
  };
}

const opened = () => foundry.applications?.instances?.get("d20ab-log");

export function openLog() {
  return (opened() ?? new (logWindowClass())()).render({ force: true });
}

onLogChange(() => { opened()?.render(); });
