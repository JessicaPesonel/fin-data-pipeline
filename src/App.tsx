import { useState } from "react";
import { runPipeline, toCsv, type PipelineResult } from "./lib/pipeline";
import { columns, sample } from "./data/sample";

export default function App() {
  const [input, setInput] = useState(sample);
  const [res, setRes] = useState<PipelineResult>(() => runPipeline(sample, columns));

  const run = () => setRes(runPipeline(input, columns));

  const download = () => {
    const blob = new Blob([toCsv(res)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cleaned.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const s = res.stats;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">FinPipe</div>
        <h1>金融数据清洗管道</h1>
        <p className="sub">
          Paste messy multi-source rows → parse · normalize (dates / amounts / full-width / OCR / nulls) · validate · dedup · export. 100% in-browser, zero deps.
        </p>
      </header>

      <main>
        <section className="io">
          <label className="io-label">输入（CSV，首行表头）</label>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <div className="actions">
            <button className="primary" onClick={run}>运行管道</button>
            <button onClick={() => { setInput(sample); setRes(runPipeline(sample, columns)); }}>载入示例</button>
            <button onClick={download}>下载清洗结果 CSV</button>
          </div>
        </section>

        <section className="stats">
          {[
            { k: "输入行", v: s.rowsIn },
            { k: "输出行", v: s.rowsOut },
            { k: "去重", v: s.duplicatesRemoved },
            { k: "规范化单元", v: s.cellsChanged },
            { k: "错误", v: s.errors, bad: s.errors > 0 },
            { k: "清洁率", v: s.cleanPct + "%", good: s.cleanPct >= 80 },
          ].map((c) => (
            <div key={c.k} className="stat">
              <div className={"stat-v " + (c.bad ? "bad" : c.good ? "good" : "")}>{c.v}</div>
              <div className="stat-k">{c.k}</div>
            </div>
          ))}
        </section>

        <section className="out">
          <div className="out-head">清洗后数据 · 高亮=已规范化 · 红=错误/空缺</div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  {res.columns.map((c) => <th key={c.key}>{c.label}<span className="ctype">{c.type}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {res.rows.map((r, i) => (
                  <tr key={i}>
                    <td className="rn">{i + 1}</td>
                    {res.columns.map((c) => {
                      const key = `${i + 1}:${c.key}`;
                      const val = r[c.key];
                      const isErr = val === null && c.required;
                      return (
                        <td key={c.key} className={(res.changed.has(key) ? "chg " : "") + (isErr ? "err" : "")}>
                          {val === null ? <span className="null">null</span> : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="issues">
          <div className="out-head">校验报告 · {res.issues.length} 项</div>
          {res.issues.length === 0 && <p className="muted">无问题。</p>}
          {res.issues.map((is, i) => (
            <div key={i} className={"issue " + is.severity}>
              <span className="ibadge">{is.severity === "error" ? "错误" : is.severity === "warn" ? "警告" : "修正"}</span>
              <span className="iloc">行 {is.row} · {is.col}</span>
              <span className="inote">{is.note}</span>
            </div>
          ))}
        </section>
      </main>

      <footer className="foot">
        <span>FinPipe · 全部清洗/校验逻辑在浏览器本地执行 · 演示数据为合成样本</span>
        <a href="https://github.com/JessicaPesonel/fin-data-pipeline" target="_blank" rel="noreferrer">GitHub · 源码与规则 ↗</a>
      </footer>
    </div>
  );
}
