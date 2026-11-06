// atbGrid.tsx — Airtable-style record grid + type-aware cell formatting.
//
// Lowercase filename on purpose: build.sh bundles every Capitalised .tsx as
// its own widget; this is a module imported by AirtableBackupApp.
//
// Field types and options follow Airtable's field model: currency/number/percent
// carry options.precision (+ symbol), percent cells are fractions (0.123 = 12.3%),
// duration is seconds, formula/rollup/lookup report options.result {type, options},
// link cells are arrays of record IDs (names come from the server's `links` map).

import type { CSSProperties, ReactNode } from "react";

export type Field = { id: string; name: string; type: string; options?: any; description?: string };
export type View = { id: string; name: string; type: string; visibleFieldIds?: string[] };
export type Group = { key: string | null; value: any; label: string; count: number; sums: Record<string, number> };
export type Rec = {
  record_id: string; created_time: string | null; fields: Record<string, any>;
  deleted_at: string | null; last_changed_at: string | null; gkey?: string | null;
};

const C = {
  card: "hsl(var(--card))",
  fg: "hsl(var(--foreground))",
  muted: "hsl(var(--muted))",
  mutedFg: "hsl(var(--muted-foreground))",
  border: "hsl(var(--border))",
};
const COMPUTED = new Set(["formula", "rollup", "multipleLookupValues"]);
const NUMERIC = new Set(["number", "currency", "percent", "duration", "count", "autoNumber", "rating"]);

export function effectiveType(f: Field): { type: string | null; options: any } {
  if (COMPUTED.has(f.type)) {
    const r = f.options?.result;
    return { type: r?.type ?? null, options: r?.options ?? {} };
  }
  return { type: f.type, options: f.options ?? {} };
}

export function isNumericField(f: Field) {
  return NUMERIC.has(effectiveType(f).type ?? "");
}

function fixed(n: number, precision: any) {
  const p = Number.isInteger(precision) ? Math.min(Math.max(precision, 0), 8) : undefined;
  return n.toLocaleString(undefined, p === undefined ? {} : { minimumFractionDigits: p, maximumFractionDigits: p });
}

function fmtDate(v: string, options: any, withTime: boolean) {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00Z` : v;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return v;
  const name = options?.dateFormat?.name;
  const tz = withTime ? (options?.timeZone && options.timeZone !== "client" ? options.timeZone : undefined) : "UTC";
  const part = (o: Intl.DateTimeFormatOptions) => {
    try { return new Intl.DateTimeFormat(undefined, { ...o, timeZone: tz }).format(d); } catch { return d.toLocaleString(); }
  };
  const y = part({ year: "numeric" }), m = part({ month: "numeric" }), day = part({ day: "numeric" });
  let date: string;
  if (name === "us") date = `${m}/${day}/${y}`;
  else if (name === "european") date = `${day}/${m}/${y}`;
  else if (name === "iso") date = `${y}-${m.padStart(2, "0")}-${day.padStart(2, "0")}`;
  else date = part({ year: "numeric", month: "long", day: "numeric" });
  if (!withTime) return date;
  const h24 = options?.timeFormat?.name === "24hour";
  return `${date} ${part({ hour: "numeric", minute: "2-digit", hour12: !h24 })}`;
}

function fmtDuration(sec: number, format: string | undefined) {
  const s = Math.abs(sec), sign = sec < 0 ? "-" : "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, "0");
  if (!format || format === "h:mm") return `${sign}${h}:${mm}`;
  const decimals = format.includes(".") ? format.split(".")[1].length : 0;
  const ss = r.toFixed(decimals).padStart(decimals ? decimals + 3 : 2, "0");
  return `${sign}${h}:${mm}:${ss}`;
}

/** Format a scalar for a field type (no chips) — used for numbers, dates, sums. */
export function formatScalar(v: any, type: string | null, options: any): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    switch (type) {
      case "currency": return `${options?.symbol ?? ""}${fixed(v, options?.precision ?? 2)}`;
      case "percent": return `${fixed(v * 100, options?.precision ?? 0)}%`;
      case "duration": return fmtDuration(v, options?.durationFormat);
      case "rating": return "★".repeat(Math.max(0, Math.min(10, Math.round(v))));
      case "number": return fixed(v, options?.precision);
      default: return v.toLocaleString();
    }
  }
  if (typeof v === "boolean") return v ? "✓" : "";
  if (typeof v === "string") {
    if (type === "date") return fmtDate(v, options, false);
    if (type === "dateTime") return fmtDate(v, options, true);
    return v;
  }
  return plainText(v);
}

/** Plain text for any cell value (search-friendly fallback). */
export function plainText(v: any): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "✓" : "";
  if (typeof v === "number" || typeof v === "string") return String(v);
  if (Array.isArray(v)) return v.map(plainText).filter(Boolean).join(", ");
  if (typeof v === "object") {
    if (typeof v.id === "string" && v.id.startsWith("att") && "filename" in v) return v.filename || v.id;
    if ("email" in v) return v.name || v.email;
    if ("label" in v && "url" in v) return v.label || v.url;
    if (typeof v.value === "string" || typeof v.value === "number") return String(v.value);
    if (typeof v.text === "string") return v.text;
    if (v.specialValue !== undefined) return String(v.specialValue);
    if (v.error) return `#ERROR ${v.error}`;
    return JSON.stringify(v);
  }
  return String(v);
}

const chip: CSSProperties = {
  display: "inline-block", padding: "1px 8px", borderRadius: 999, fontSize: 11, marginRight: 4,
  background: "hsl(var(--primary) / 0.12)", border: "1px solid hsl(var(--primary) / 0.25)", color: C.fg,
  maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "middle",
};

/** Render a cell the way Airtable shows it. */
export function formatCell(v: any, f: Field, links: Record<string, string>): ReactNode {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) return null;
  if (f.type === "multipleRecordLinks" && Array.isArray(v)) {
    return v.map((id: string) => <span key={id} style={chip} title={id}>{links[id] ?? id}</span>);
  }
  const { type, options } = effectiveType(f);
  if (f.type === "singleSelect" || (type === "singleSelect" && typeof v === "string")) return <span style={chip}>{v}</span>;
  if (type === "multipleSelects" && Array.isArray(v)) return v.map((x: string, i: number) => <span key={i} style={chip}>{x}</span>);
  if (type === "multipleAttachments" && Array.isArray(v)) return `📎 ${v.map(plainText).join(", ")}`;
  if (type === "checkbox") return v ? "✓" : null;
  if (Array.isArray(v)) {
    // lookups / rollups with a typed result
    return v.map((x) => (typeof x === "object" && x !== null ? plainText(x) : formatScalar(x, type, options)))
      .filter(Boolean).join(", ");
  }
  if (typeof v === "object") return plainText(v);
  return formatScalar(v, type, options);
}

/** Display text of a group's value (links already resolved server-side in `label`). */
function groupText(g: Group, f: Field | undefined): string {
  if (!f || g.value === null || g.value === undefined) return g.label || "(Empty)";
  if (f.type === "multipleRecordLinks") return g.label || "(Empty)";
  const { type, options } = effectiveType(f);
  if (Array.isArray(g.value)) return g.label || "(Empty)";
  return formatScalar(g.value, type, options) || g.label || "(Empty)";
}

function sumText(n: number | undefined, f: Field) {
  if (n === undefined) return "";
  const { type, options } = effectiveType(f);
  return formatScalar(n, type === "count" ? "number" : type, options);
}

const th: CSSProperties = {
  textAlign: "left", padding: "8px 10px", fontWeight: 600, whiteSpace: "nowrap",
  borderBottom: `1px solid ${C.border}`, background: C.muted, cursor: "pointer", userSelect: "none",
};
const td: CSSProperties = {
  padding: "7px 10px", maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis",
  whiteSpace: "nowrap", borderBottom: `1px solid ${C.border}`, background: "inherit",
};
const sticky: CSSProperties = { position: "sticky", left: 0, zIndex: 1 };

export function RecordGrid(props: {
  columns: Field[];
  records: Rec[];
  links: Record<string, string>;
  groups: Group[];
  groupField?: Field;
  totals: Record<string, number>;
  summable: Set<string>;
  sort: { fid: string; dir: "asc" | "desc" } | null;
  onSort: (fid: string) => void;
  onOpen: (r: Rec) => void;
  loading: boolean;
  emptyText: string;
}) {
  const { columns, records, links, groups, groupField, totals, summable, sort } = props;
  const byKey = new Map(groups.map((g) => [g.key ?? "null", g]));
  const rows: ReactNode[] = [];
  let prevKey: string | undefined;
  records.forEach((r, idx) => {
    if (groupField) {
      const k = r.gkey ?? "null";
      if (idx === 0 || k !== prevKey) {
        const g = byKey.get(k);
        rows.push(
          <tr key={`g:${k}:${idx}`} style={{ background: C.muted }}>
            {columns.map((f, i) => (
              <td key={f.id} style={{ ...td, ...(i === 0 ? sticky : {}), background: C.muted, fontWeight: 600, paddingTop: 10 }}>
                {i === 0 ? (
                  <span>
                    <span style={{ fontSize: 10, color: C.mutedFg, textTransform: "uppercase", marginRight: 6 }}>{groupField.name}</span>
                    {g ? groupText(g, groupField) : "(Empty)"}
                    <span style={{ color: C.mutedFg, fontWeight: 400, marginLeft: 8 }}>{g?.count ?? ""}</span>
                  </span>
                ) : summable.has(f.id) && g?.sums[f.id] !== undefined ? (
                  <span style={{ color: C.mutedFg, fontWeight: 400, float: "right" }}>Sum {sumText(g.sums[f.id], f)}</span>
                ) : null}
              </td>
            ))}
          </tr>,
        );
      }
      prevKey = k;
    }
    rows.push(
      <tr key={r.record_id} onClick={() => props.onOpen(r)}
        style={{ cursor: "pointer", background: C.card, opacity: r.deleted_at ? 0.55 : 1 }}
        onMouseEnter={(e) => (e.currentTarget.style.background = C.muted)}
        onMouseLeave={(e) => (e.currentTarget.style.background = C.card)}>
        {columns.map((f, i) => {
          const numeric = isNumericField(f);
          return (
            <td key={f.id} style={{ ...td, ...(i === 0 ? { ...sticky, fontWeight: 500 } : {}), textAlign: numeric ? "right" : "left" }}>
              {i === 0 && r.deleted_at && <span style={{ ...chip, background: "hsl(0 72% 51% / 0.12)", borderColor: "hsl(0 72% 51% / 0.3)" }}>deleted</span>}
              {formatCell(r.fields?.[f.id], f, links) ?? (i === 0 ? <span style={{ color: C.mutedFg }}>{r.record_id}</span> : null)}
            </td>
          );
        })}
      </tr>,
    );
  });

  const anyTotals = columns.some((f) => summable.has(f.id) && totals[f.id] !== undefined);
  return (
    <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, borderRadius: 8, maxHeight: 640, overflowY: "auto" }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 0, fontSize: 12, minWidth: "100%" }}>
        <thead style={{ position: "sticky", top: 0, zIndex: 2 }}>
          <tr>
            {columns.map((f, i) => (
              <th key={f.id} onClick={() => props.onSort(f.id)}
                style={{ ...th, ...(i === 0 ? { ...sticky, zIndex: 3 } : {}), textAlign: isNumericField(f) ? "right" : "left" }}
                title={`${f.type}${f.description ? ` — ${f.description}` : ""}. Click to sort.`}>
                {f.name}{sort?.fid === f.id ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows}
          {!props.loading && records.length === 0 && (
            <tr><td colSpan={Math.max(columns.length, 1)} style={{ ...td, textAlign: "center", color: C.mutedFg, padding: 18 }}>{props.emptyText}</td></tr>
          )}
        </tbody>
        {anyTotals && (
          <tfoot style={{ position: "sticky", bottom: 0 }}>
            <tr>
              {columns.map((f, i) => (
                <td key={f.id} style={{ ...td, ...(i === 0 ? sticky : {}), background: C.muted, textAlign: "right", color: C.mutedFg }}>
                  {i === 0 ? <span style={{ float: "left" }}>Total</span> : null}
                  {summable.has(f.id) && totals[f.id] !== undefined ? `Sum ${sumText(totals[f.id], f)}` : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
