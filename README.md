# FinPipe — 金融数据清洗管道 / financial data cleaning pipeline

A 100%-in-browser **data cleaning & validation pipeline** for messy multi-source
financial rows. Paste CSV → it parses, **normalizes** (dates, amounts, full-width
characters, OCR slips, null markers), **validates** against per-column rules,
**de-duplicates**, and lets you export clean CSV — with a per-cell change log and a
row/column issue report.

> **Live:** https://fin-data-pipeline.vercel.app
> **Stack:** Vite + React + TypeScript, zero runtime deps, no backend.

---

## Why

Real financial data arrives dirty: `2023/13/01`, `￥２，４００` (full-width),
`1OOO` (OCR O→0), `  trailing spaces  `, `N/A`, lower-case currency codes,
duplicate reference IDs. FinPipe makes the cleaning **deterministic, inspectable,
and reproducible** instead of a pile of ad-hoc spreadsheet fixes.

## Pipeline (`src/lib/pipeline.ts`)

```
CSV ──► parse ──► per-column normalize ──► validate ──► de-dup ──► clean rows + issue report
```

**Normalizers** (pure functions, all unit-testable):
- **date** — accepts `YYYY/M/D`, `YYYY.M.D`, `YYYY-M-D`, `YYYYMMDD`; emits ISO
  `YYYY-MM-DD`; range-checks month/day and flags impossible dates (`2023/13/01`).
- **amount** — strips `¥ $ € £`, ASCII/full-width commas and spaces; repairs common
  OCR slips (`O→0`, `l/I→1`); parses to a number rounded to 2 dp.
- **text** — full-width→half-width, whitespace collapse + trim; optional upper-case
  (e.g. currency code `cny → CNY`); maps null markers (`N/A`, `-`, `null`, …) to `null`.
- **id** — used as the de-duplication key.

**Validation** produces typed issues with severity:
- `fix` — a value was normalized (logged with before→after),
- `error` — unparseable value or a missing **required** field,
and the **clean rate** = rows with no error / total output rows.

**De-dup** drops rows whose `id` column repeats (keeps first), counted in stats.

## UI (`src/App.tsx`)

Editable input, one-click run, six headline stats (rows in/out, duplicates removed,
cells normalized, errors, clean %), the cleaned table (normalized cells highlighted
amber, error/empty cells red), the full issue report, and **Export clean CSV**.

## Run locally

```bash
npm install
npm run dev
npm run build
```

No env vars, no API key, no server.

## Roadmap

- [ ] Column auto-typing + user-defined rules in the UI.
- [ ] Quoted-CSV / XLSX ingestion.
- [ ] Pluggable validators (regex, range, enum, foreign-key).

## License

MIT © Longyu Xu
