import { useState } from "react";
import type { Report, Row } from "./client";

type Observation = { id: number; title: string; date: string; row: Row };
type Series = { name: string; unit: string; points: Observation[] };

function labSeries(reports: Report[]) {
  const series = new Map<string, Series>();
  const ordered = [...reports].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  for (const report of ordered) {
    for (const row of report.rows) {
      const key = JSON.stringify([row.name.toLowerCase(), row.unit]);
      const item = series.get(key) ?? { name: row.name, unit: row.unit, points: [] };
      item.points.push({ id: report.id, date: report.date, title: report.title, row });
      series.set(key, item);
    }
  }
  return [...series].filter(([, item]) => item.points.length >= 2);
}

function TrendChart({ series }: { series: Series }) {
  const { points, unit } = series;
  const dates = points.map(point => Date.parse(point.date));
  const values = points.map(point => Number(point.row.value));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = (high - low) * 0.12 || Math.abs(low) * 0.05 || 1;
  const min = low - padding;
  const max = high + padding;
  const span = dates[dates.length - 1] - dates[0];
  const sameDate = span === 0;
  const positions = values.map((value, index) => ({
    x: 95 + 475 * (sameDate ? index / (dates.length - 1) : (dates[index] - dates[0]) / span),
    y: 194 - 168 * (value - min) / (max - min),
  }));
  const ticks = [min, (min + max) / 2, max];
  const format = new Intl.NumberFormat("en-IN", { maximumSignificantDigits: 6 });
  return <figure className="trendChart">
    <svg viewBox="0 0 600 225" aria-hidden="true">
      {ticks.map((value, index) => <g key={index}>
        <text x="85" y={198 - 84 * index} textAnchor="end">{format.format(value)}</text>
        <line x1="95" x2="570" y1={194 - 84 * index} y2={194 - 84 * index} />
      </g>)}
      <polyline points={positions.map(({ x, y }) => x + "," + y).join(" ")} />
      {positions.map(({ x, y }, index) => <circle key={points[index].id} cx={x} cy={y} r="4">
        <title>{points[index].date} · {points[index].row.value} {unit}</title>
      </circle>)}
    </svg>
    <figcaption>
      Values in {unit} · {sameDate ? points[0].date + " · plotted in saved order" :
        points[0].date + " to " + points[points.length - 1].date}
    </figcaption>
  </figure>;
}

export function Trends({ reports }: { reports: Report[] }) {
  const options = labSeries(reports);
  const [selected, setSelected] = useState("");
  const [key, series] = options.find(([id]) => id === selected) ?? options[0] ?? [];
  return <section className="left stack">
    <h1>Report trends</h1>
    {!series ? <p>Save at least two reports with the same test and unit to see a trend.</p> : (
      <>
        <label>Test and unit<select value={key} onChange={event => setSelected(event.target.value)}>
          {options.map(([id, item]) => <option key={id} value={id}>{item.name} ({item.unit})</option>)}
        </select></label>
        <p>Review the original ranges and testing methods when comparing readings.</p>
        <TrendChart series={series} />
        <div className="trendTable">
          <table>
            <caption>{series.name} readings · {series.unit}</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Value</th><th scope="col">Reported range</th><th scope="col">Source report</th></tr></thead>
            <tbody>{series.points.map(({ id, date, row, title }) => <tr key={id}>
              <td>{date}</td><td>{row.value}</td><td>{row.reference || "Unavailable"}</td><td>{title} · Page {row.page}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </>
    )}
  </section>;
}
