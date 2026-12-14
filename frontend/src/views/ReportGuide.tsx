import { useState } from "react";
import type { Report } from "./client";

export function ReportGuide({ report }: { report: Report }) {
  const [test, setTest] = useState("");
  const [question, setQuestion] = useState("reading");
  if (!report.rows.length) return null;
  const reading = report.rows.find(row => row.name === test) ?? report.rows[0];
  return <details className="visitNotes">
    <summary>Ask about this report</summary>
    <div className="stack">
      <div className="pair">
        <label>Measurement<select value={reading.name} onChange={event => setTest(event.target.value)}>
          {report.rows.map(row => <option key={row.name}>{row.name}</option>)}
        </select></label>
        <label>Question<select value={question} onChange={event => setQuestion(event.target.value)}>
          <option value="reading">What did the lab report?</option>
          <option value="range">How does it compare with its range?</option>
          <option value="visit">What could I ask my doctor?</option>
        </select></label>
      </div>
      <div className="guideAnswer" aria-live="polite">
        {question === "reading" && <p>{reading.name} was recorded as <strong>{reading.value} {reading.unit}</strong>.</p>}
        {question === "range" && <p>
          The reviewed value is <strong>{reading.value} {reading.unit}</strong>.
          {reading.reference ? " The printed range is " + reading.reference + "." : " This row has no printed range."}
          {" "}{{
            above: "The value is above the reported range.",
            below: "The value is below the reported range.",
            within: "The value is within the reported range.",
            unknown: "MediBridge could not assess this value against the printed range.",
          }[reading.status ?? "unknown"]}
        </p>}
        {question === "visit" && <p>“How should I interpret my {reading.name} reading of {reading.value} {reading.unit} alongside my other results?”</p>}
        <p>Source · {report.title} · Page {reading.page}</p>
        <a href="https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/" target="_blank" rel="noreferrer">How to understand lab results · MedlinePlus</a>
      </div>
    </div>
  </details>;
}
