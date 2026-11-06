// tests/render_widget.mjs — render AirtableBackupApp in jsdom with React 18,
// feeding it real route responses captured by test_e2e.py (ATB_FIXTURES).
// Run via tests/run.sh. Usage: node render_widget.mjs <bundle.mjs> <fixtures.json>
import { JSDOM } from "jsdom";
import fs from "fs";

const [bundlePath, fixturesPath] = process.argv.slice(2);
const fx = JSON.parse(fs.readFileSync(fixturesPath, "utf8"));
const dom = new JSDOM("<!doctype html><div id=root></div>", { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const errors = [];
console.error = (...a) => {
  const m = a.map(String).join(" ");
  if (!m.includes("Not implemented: navigation")) errors.push(m); // jsdom can't follow <a download>
};
const calls = [];
globalThis.URL.createObjectURL = dom.window.URL.createObjectURL = () => "blob:x";
globalThis.URL.revokeObjectURL = dom.window.URL.revokeObjectURL = () => {};

function route(path) {
  const [p, q] = path.split("?");
  const params = new URLSearchParams(q || "");
  if (p === "/summary") return fx.summary;
  if (p === "/bases") return fx.bases;
  if (p === "/changes") return fx.changes;
  if (p === "/tables") return fx.tables;
  if (p === "/records") return params.get("group_by") ? fx.records_grouped : fx.records;
  if (p === "/record") return fx.record;
  return null;
}
window.NousViz = {
  widgets: {
    apiFetch: async (url) => {
      const path = url.replace("/api/plugins/airtable-backup", "");
      calls.push(path);
      const body = route(path);
      const file = path.startsWith("/attachments/") || path.startsWith("/export/");
      return {
        ok: !!body || file, status: body || file ? 200 : 404, json: async () => body,
        blob: async () => new dom.window.Blob(["x"]), headers: { get: () => 'attachment; filename="x"' },
      };
    },
    formatNumber: (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","), // throws on null, like the host
    formatBytes: (b) => `${b} B`,
    formatRelativeTime: (i) => (i ? "a while ago" : "—"),
    formatAbsoluteTime: (i) => i || "—",
    cn: (...a) => a.filter(Boolean).join(" "),
  },
};

const React = await import("react");
const { act } = React;
const { createRoot } = await import("react-dom/client");
const { default: App } = await import(bundlePath);
const root = createRoot(document.getElementById("root"));
const settle = async () => { for (let i = 0; i < 10; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
let failed = 0;
const ok = (c, l) => { console.log((c ? "  PASS " : "  FAIL ") + l); if (!c) failed++; };
const text = () => document.body.textContent;

await act(async () => root.render(React.createElement(App, { pluginId: "airtable-backup", dashboardName: "overview", config: {} })));
await settle();

const headers = [...document.querySelectorAll("thead th")].map((th) => th.textContent);
ok(JSON.stringify(headers) === JSON.stringify(["Name", "RRP", "Company", "Status"]), `columns follow the Airtable view ${JSON.stringify(headers)}`);
const firstRow = [...document.querySelectorAll("tbody tr")][0];
const cells = firstRow ? [...firstRow.querySelectorAll("td")].map((td) => td.textContent) : [];
const r0 = fx.records.records[0];
const expAmt = `$${r0.fields.fldAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
ok(cells[1] === expAmt, `currency formatted (${cells[1]} == ${expAmt})`);
ok(cells[2] === fx.records.links[r0.fields.fldCo[0]], `link shows name (${cells[2]})`);
ok(text().includes("Sum $336,150.00"), "totals footer shows formatted currency sum");
ok(!text().includes("recCo"), "no raw linked record IDs visible in the grid");

// Group by Company
const groupSelect = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent === "None"));
await act(async () => {
  groupSelect.value = "fldCo";
  groupSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
});
await settle();
ok(calls.some((c) => c.startsWith("/records?") && c.includes("group_by=fldCo")), "group-by requests grouped records");
const g0 = fx.records_grouped.groups[0];
ok(text().includes(`${g0.label}`) && text().includes("Sum $"), `group header shows "${g0.label}" with sums`);

// Open the record panel
const row = [...document.querySelectorAll("tbody tr")].find((tr) => tr.style.cursor === "pointer");
await act(async () => row.dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
await settle();
ok(text().includes("History") && text().includes(fx.record.links.recCo2), "record panel shows linked name");
ok(errors.length === 0, `no console errors (${errors.length})${errors.length ? ": " + errors[0].slice(0, 300) : ""}`);
root.unmount();
console.log(failed ? `\n${failed} WIDGET CHECK(S) FAILED` : "\nWIDGET CHECKS PASSED");
process.exit(failed ? 1 : 0);
