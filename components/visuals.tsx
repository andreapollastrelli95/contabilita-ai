"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { plotData, type Visual } from "@/lib/visuals";

const colors = ["#245847", "#699580", "#a3b87d", "#617d9a", "#b57352", "#92658a", "#be9c50", "#8b9e91"];
const number = Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

export function VisualBlock({ visual }: { visual: Visual }) {
  const render = () => {
    if (visual.type === "risk") return <>
      <div className="risk-grid" aria-label="Probabilità sull’asse verticale, impatto sull’asse orizzontale">
        {[5, 4, 3, 2, 1].flatMap((probability) => [1, 2, 3, 4, 5].map((impact) => {
          const count = visual.risks.filter((risk) => risk.probability === probability && risk.impact === impact).length;
          return <span key={probability + ":" + impact} data-risk={probability * impact >= 15 ? "high" : probability * impact >= 6 ? "medium" : "low"}
            aria-label={"Probabilità " + probability + ", impatto " + impact + ", rischi " + count}>{count || "·"}</span>;
        }))}
      </div>
      <div className="visual-table"><table><thead><tr>{["Rischio","Prob.","Impatto","P × I","Azione"].map((item) => <th key={item} scope="col">{item}</th>)}</tr></thead>
        <tbody>{visual.risks.map((risk, index) => <tr key={index}><th scope="row">{risk.label}</th><td>{risk.probability}</td><td>{risk.impact}</td><td>{risk.probability * risk.impact}</td><td>{risk.action}</td></tr>)}</tbody></table></div>
    </>;
    if (visual.type === "table") return <div className="visual-table"><table><thead><tr>{visual.headers.map((cell, index) => <th scope="col" key={index}>{cell}</th>)}</tr></thead>
      <tbody>{visual.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>;
    if ("steps" in visual) return <ol className={"visual-steps " + visual.type}>{visual.steps.map((step, index) => <li key={index}><strong>{step.label}</strong><span>{step.detail}</span></li>)}</ol>;
    const points = plotData(visual.points);
    const unit = visual.unit ? " " + visual.unit : "";
    if (visual.type === "kpi") return <div className="visual-kpi">{points.map((point, index) => <div key={index}><span>{point.label}</span><strong>{number.format(point.value)}{unit}</strong></div>)}</div>;
    const axis = <><CartesianGrid stroke="var(--line)" strokeDasharray="3 3"/><XAxis dataKey="label" tick={{ fontSize: 11 }}/><YAxis tick={{ fontSize: 11 }}/></>;
    return <>
      <div className="visual-plot" role="img" aria-label={visual.title}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {visual.type === "pie" ? <PieChart><Pie data={points} dataKey="value" nameKey="label" animationDuration={0}>{points.map((_, i) => <Cell key={i} fill={colors[i % colors.length]}/>)}</Pie><Tooltip/></PieChart>
            : visual.type === "line" ? <LineChart data={points}>{axis}<Tooltip/><Line type="linear" dataKey="value" stroke="#447967" strokeWidth={2} isAnimationActive={false}/></LineChart>
              : <BarChart data={points}>{axis}<Tooltip/><Bar dataKey={visual.type === "waterfall" ? "range" : "value"} fill="#447967" isAnimationActive={false}>
                {visual.type === "waterfall" && points.map((point, i) => <Cell key={i} fill={point.value < 0 ? "#b57352" : "#447967"}/>)}</Bar></BarChart>}
        </ResponsiveContainer>
      </div>
      <details><summary>Dati del grafico</summary><ul>{points.map((point, index) => <li key={index}>{point.label} · {number.format(point.value)}{unit}{visual.type === "waterfall" ? " · progressivo " + number.format(point.total) + unit : ""}</li>)}</ul></details>
    </>;
  };
  return <figure className="box stack report-visual"><figcaption><strong>{visual.title}</strong><small>{visual.basis}</small></figcaption>{render()}</figure>;
}
