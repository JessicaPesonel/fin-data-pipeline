import { type ColSpec } from "../lib/pipeline";

export const columns: ColSpec[] = [
  { key: "date", label: "日期", type: "date", required: true },
  { key: "counterparty", label: "对手方", type: "text", required: true },
  { key: "amount", label: "金额", type: "amount", required: true },
  { key: "currency", label: "币种", type: "text", upper: true },
  { key: "ref_id", label: "流水号", type: "id", required: true },
];

// Deliberately messy multi-source rows: mixed date formats, an invalid date,
// full-width digits + full-width thousands separator, an OCR slip (O→0),
// stray whitespace, a missing required field, null markers, lower-case currency,
// and a duplicate ref_id. (No ASCII commas inside fields, so naive CSV holds.)
export const sample = `date,counterparty,amount,currency,ref_id
2023/05/01, 某某贸易 ,¥1200.00,cny,TX001
2023.5.2,Acme Corp,￥２，４００,CNY,TX002
2023/13/01,Bad Date Co,500,CNY,TX003
20230504, ,1OOO,usd,TX004
2023-05-05,Dup Co,800,CNY,TX001
N/A,Null Date Co,,cny,TX005
2023/05/06,  Trailing Co  ,1500 ,Cny,TX006`;
