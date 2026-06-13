/**
 * Browser-side financial-data cleaning & validation pipeline — zero deps.
 * Stages: parse → normalize → validate → dedup, with a per-cell change log
 * and a row/column-level issue report. All transforms are pure and inspectable.
 */

export type ColType = "date" | "amount" | "text" | "id";

export interface ColSpec {
  key: string;
  label: string;
  type: ColType;
  required?: boolean;
  upper?: boolean; // normalize to upper-case (e.g. currency code)
}

export type CleanValue = string | number | null;

export interface Issue {
  row: number; // 1-based row in cleaned output
  col: string;
  severity: "fix" | "warn" | "error";
  note: string;
}

export interface PipelineResult {
  columns: ColSpec[];
  rows: Record<string, CleanValue>[];
  changed: Set<string>; // "row:col" keys whose value was modified
  issues: Issue[];
  stats: {
    rowsIn: number;
    rowsOut: number;
    duplicatesRemoved: number;
    cellsChanged: number;
    errors: number;
    cleanPct: number;
  };
}

// ── normalizers ────────────────────────────────────────────────

const fullToHalf = (s: string) =>
  s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, " ");

const tidy = (s: string) => fullToHalf(s).replace(/\s+/g, " ").trim();

const NULLISH = new Set(["", "-", "—", "n/a", "na", "null", "none", "/"]);

function normDate(raw: string): { v: CleanValue; fixed: boolean; err?: string } {
  const s = tidy(raw);
  if (NULLISH.has(s.toLowerCase())) return { v: null, fixed: s !== "" };
  let y = "", m = "", d = "";
  let mt = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (mt) [, y, m, d] = mt;
  else if ((mt = s.match(/^(\d{4})(\d{2})(\d{2})$/))) [, y, m, d] = mt;
  else return { v: s, fixed: false, err: "无法识别的日期格式" };
  const mi = +m, di = +d;
  if (mi < 1 || mi > 12 || di < 1 || di > 31) return { v: null, fixed: true, err: `非法日期 ${s}` };
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return { v: iso, fixed: iso !== s };
}

function normAmount(raw: string): { v: CleanValue; fixed: boolean; err?: string } {
  const s0 = tidy(raw);
  if (NULLISH.has(s0.toLowerCase())) return { v: null, fixed: s0 !== "" };
  // strip currency symbols / separators; fix common OCR slips (O→0, l/I→1)
  let s = s0.replace(/[¥$€£,，\s]/g, "").replace(/[Oo](?=\d|$)/g, "0").replace(/[lI](?=\d|$)/g, "1");
  const num = Number(s);
  if (!Number.isFinite(num)) return { v: s0, fixed: false, err: `无法解析金额 ${s0}` };
  return { v: Math.round(num * 100) / 100, fixed: String(num) !== s0 };
}

function normText(raw: string, upper?: boolean): { v: CleanValue; fixed: boolean } {
  let s = tidy(raw);
  if (NULLISH.has(s.toLowerCase())) return { v: null, fixed: raw.trim() !== "" };
  if (upper) s = s.toUpperCase();
  return { v: s, fixed: s !== raw };
}

// ── pipeline ───────────────────────────────────────────────────

export function parseCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "")
    .map((l) => l.split(","));
}

export function runPipeline(csv: string, columns: ColSpec[]): PipelineResult {
  const grid = parseCsv(csv);
  const header = grid[0]?.map((h) => tidy(h)) ?? [];
  const body = grid.slice(1);

  const colIndex = columns.map((c) => {
    const i = header.findIndex((h) => h === c.key || h === c.label);
    return i >= 0 ? i : columns.indexOf(c);
  });

  const rows: Record<string, CleanValue>[] = [];
  const changed = new Set<string>();
  const issues: Issue[] = [];
  const seenIds = new Set<string>();
  let duplicatesRemoved = 0;
  let cellsChanged = 0;

  for (const cells of body) {
    const out: Record<string, CleanValue> = {};
    const rowNo = rows.length + 1;
    let dupSkip = false;
    const pending: Issue[] = [];

    columns.forEach((c, ci) => {
      const raw = cells[colIndex[ci]] ?? "";
      let res: { v: CleanValue; fixed: boolean; err?: string };
      if (c.type === "date") res = normDate(raw);
      else if (c.type === "amount") res = normAmount(raw);
      else res = normText(raw, c.upper);

      out[c.key] = res.v;
      const cellKey = `${rowNo}:${c.key}`;
      if (res.fixed) {
        changed.add(cellKey);
        cellsChanged++;
        pending.push({ row: rowNo, col: c.key, severity: "fix", note: `规范化：「${raw.trim()}」→「${res.v ?? "null"}」` });
      }
      if (res.err) pending.push({ row: rowNo, col: c.key, severity: "error", note: res.err });
      if (res.v === null && c.required) pending.push({ row: rowNo, col: c.key, severity: "error", note: "必填字段为空" });

      if (c.type === "id" && res.v != null) {
        const id = String(res.v);
        if (seenIds.has(id)) dupSkip = true;
        else seenIds.add(id);
      }
    });

    if (dupSkip) {
      duplicatesRemoved++;
      continue; // drop duplicate, do not emit its row/issues
    }
    rows.push(out);
    issues.push(...pending);
  }

  const errorRows = new Set(issues.filter((i) => i.severity === "error").map((i) => i.row));
  const cleanPct = rows.length ? Math.round(((rows.length - errorRows.size) / rows.length) * 100) : 100;

  return {
    columns,
    rows,
    changed,
    issues,
    stats: {
      rowsIn: body.length,
      rowsOut: rows.length,
      duplicatesRemoved,
      cellsChanged,
      errors: issues.filter((i) => i.severity === "error").length,
      cleanPct,
    },
  };
}

export function toCsv(result: PipelineResult): string {
  const head = result.columns.map((c) => c.key).join(",");
  const lines = result.rows.map((r) => result.columns.map((c) => (r[c.key] ?? "")).join(","));
  return [head, ...lines].join("\n");
}
