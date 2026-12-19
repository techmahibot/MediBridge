import { ReportSummary } from "./ReportSummary";
import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Plus, Printer, Trash2, X } from "lucide-react";
import { ReportGuide } from "./ReportGuide";
import { request, type Account, type FamilyMember, type Report, type RangeStatus, type Row, type Save } from "./client";

const rangeLabels = {
  above: "↑ Above reported range",
  below: "↓ Below reported range",
  within: "Within reported range",
  unknown: "Unable to assess",
};

function RangeLabel({status}: {status: RangeStatus}) {
  return <span className={"rangeLabel " + status}>{rangeLabels[status]}</span>;
}

export function Review({ rows, title, today, save, pages, family }: Omit<Report,"date"|"id"> & {today:string; save:Save; family:FamilyMember[]}) {
  const [values, setValues] = useState(rows);
  const [confirmed, setConfirmed] = useState(false);
  const [preview, setPreview] = useState<{rows: Row[]; statuses?: RangeStatus[]}>();
  useEffect(() => {
    if (!values.length) return;
    let active = true;
    const timer = setTimeout(() => {
      request<RangeStatus[]>("reports/range-check", values)
        .then(statuses => { if (active) setPreview({rows:values, statuses}); })
        .catch(() => { if (active) setPreview({rows:values}); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [values]);

  function update(next: Row[]) {
    setValues(next);
    setConfirmed(false);
  }
  return <form className="stack panel" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save("reports", { title:data.get("title"), collected:data.get("date"), pages, rows:values, confirmed, family_id:Number(data.get("family")) || null });
  }}>
    <h2>Review before saving</h2>
    <p>Check each row against the source text below. Only save your own results. Labels update as you edit. Leave unknown ranges blank.</p>
    <div className="pair">
      <label>Report name<input required name="title" defaultValue={title} maxLength={150}/></label>
      <label>Report date<input required name="date" type="date" max={today}/></label>
    </div>
    {values.length > 0 && <section className="reportOverview" aria-live="polite" aria-label="Report overview">
      <h3>Report overview</h3>
      <p>Start with results outside the range printed by the lab. This range check is a reading aid, not a measure of urgency.</p>
      {preview?.rows === values && preview.statuses ? (() => {
        const grouped: Record<RangeStatus, Row[]> = { above: [], below: [], within: [], unknown: [] };
        values.forEach((row, index) => grouped[preview.statuses![index] ?? "unknown"].push(row));
        return <>
          {(grouped.above.length + grouped.below.length > 0) && <section className="overviewGroup needsReview">
            <h4>Review these results first <span>{grouped.above.length + grouped.below.length}</span></h4>
            <p>These results are outside their reported ranges. Discuss them with your healthcare professional.</p>
            <ul>{values.map((row, index) => ({row, status: preview.statuses![index]}))
              .filter(item => item.status === "above" || item.status === "below")
              .map(({row, status}, index) => <li key={row.name + row.page + index}>
              <strong>{row.name}: {row.value} {row.unit}</strong>
              <small>{status === "below" ? "Below" : "Above"} reported range · {row.reference || "Range unavailable"} · Page {row.page}</small>
            </li>)}</ul>
          </section>}
          {grouped.unknown.length > 0 && <section className="overviewGroup">
            <h4>Check these details <span>{grouped.unknown.length}</span></h4>
            <p>A range is missing or could not be assessed. Check the original report.</p>
            <ul>{grouped.unknown.map((row, index) => <li key={row.name + row.page + index}>
              <strong>{row.name}: {row.value} {row.unit}</strong><small>Range needs review · Page {row.page}</small>
            </li>)}</ul>
          </section>}
          {grouped.within.length > 0 && <section className="overviewGroup inRange">
            <h4>Within reported range <span>{grouped.within.length}</span></h4>
            <ul>{grouped.within.map((row, index) => <li key={row.name + row.page + index}>
              <strong>{row.name}: {row.value} {row.unit}</strong><small>Reported range {row.reference} · Page {row.page}</small>
            </li>)}</ul>
          </section>}
        </>;
      })() : <p>Checking the results against the ranges printed by the lab…</p>}
    </section>}
    {family.length > 0 && <label>Report belongs to<select name="family">
      <option value="">Me</option>
      {family.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
    </select></label>}
    {!values.length && <p>No measurements selected. Add a row to enable comparisons or save the text alone.</p>}
    {values.map((row, i) => <div className="fields" key={i}>
      <div className="rangePreview">
        {preview?.rows === values && preview.statuses?.[i]
          ? <RangeLabel status={preview.statuses[i]} />
          : <small>{preview?.rows === values ? "Range check unavailable" : "Checking range…"}</small>}
      </div>
      {(["name","value","unit","reference"] as const).map((key,j) => <label key={key}>
        {["Test","Value","Unit","Range"][j]}
        <input value={row[key]} required={key !== "reference"} onChange={e => update(values.map((v,k) => k === i ? {...v,[key]: e.target.value} : v))}/>
      </label>)}
      <label>Page<select value={row.page} onChange={e => update(values.map((v,k) => k === i ? {...v,page:Number(e.target.value)} : v))}>
        {pages.map(p => <option key={p.page}>{p.page}</option>)}
      </select></label>
      <button type="button" aria-label={"Remove row "+(i+1)} onClick={() => update(values.filter((_,k) => k !== i))}><X size={18}/></button>
    </div>)}
    <button type="button" onClick={() => update([...values,{name:"",value:"",unit:"",reference:"",page:1}])}><Plus size={18}/>Add measurement</button>
    <label className="check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/>I checked the date and values against the report.</label>
    <button className="primary" disabled={!confirmed}>Save report</button>
  </form>;
}

const groupOrder: RangeStatus[] = ["above", "below", "unknown", "within"];

export function ReportReadings({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p>This report has no reviewed measurements.</p>;
  const groups: Record<RangeStatus, Row[]> = { above: [], below: [], within: [], unknown: [] };
  for (const row of rows) groups[row.status ?? "unknown"].push(row);
  return <div className="reportReadings">
    {groupOrder.map(status => {
      const rows = groups[status];
      if (!rows.length) return null;
      return <section key={status} aria-label={rangeLabels[status]}>
        <h3><RangeLabel status={status} /> <span>({rows.length})</span></h3>
        <ul>
          {rows.map(row => <li key={row.name} className="readingResult">
            <strong>{row.name} · {row.value} {row.unit}</strong>
            <small>Reported range {row.reference || "unavailable"} · Page {row.page}</small>
          </li>)}
        </ul>
      </section>;
    })}
  </div>;
}

type VisitNotes = { questions: string; concerns: string };

export function History({user, save, reports = user.reports, focusedReport}:{user:Account;save:Save;reports?:Report[];focusedReport?:number}) {
  const [printReport, setPrintReport] = useState<{ report: Report; visit?: VisitNotes } | null>(null);

  useEffect(() => {
    const clearSummary = () => setPrintReport(null);
    window.addEventListener("afterprint", clearSummary);
    return () => window.removeEventListener("afterprint", clearSummary);
  }, []);

  function printSummary(report: Report, visit?: VisitNotes) {
    flushSync(() => setPrintReport({ report, visit }));
    window.print();
  }

  useEffect(() => {
    if (!focusedReport) return;
    const report = document.getElementById("report-" + focusedReport);
    report?.scrollIntoView({ block: "start" });
    report?.querySelector("summary")?.focus({ preventScroll: true });
  }, [focusedReport]);

  const nameFor = (report: Report) => user.family.find(member => member.id === report.family_id)?.name;

  if (!reports.length) return <p className="panel">Your saved reports will appear here.</p>;
  return <>
    {reports.map(report =>
    <details key={report.id + "/" + (focusedReport === report.id)} id={"report-" + report.id} className="panel" open={focusedReport === report.id || undefined}>
      <summary>{report.title} · {report.date}{nameFor(report) && " · " + nameFor(report)}</summary>
      <ReportSummary rows={report.rows} />
      <ReportGuide report={report} />
      <button type="button" onClick={() => printSummary(report)}><Printer size={18} />Print summary</button>
      <details className="visitNotes">
        <summary>Prepare for a doctor visit</summary>
        <form className="stack" onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          printSummary(report, {
            concerns: String(fields.get("concerns") ?? "").trim(),
            questions: String(fields.get("questions") ?? "").trim(),
          });
        }}>
          <p>Include questions and concerns for this visit. These notes stay on this screen until you leave the report view.</p>
          <label>Concerns<textarea name="concerns" rows={3} maxLength={1500} /></label>
          <label>Questions for your doctor<textarea name="questions" rows={3} maxLength={1500} /></label>
          <button className="primary"><Printer size={18} />Print visit summary</button>
        </form>
      </details>
      <details className="visitNotes"><summary>View extracted text</summary>
      {report.pages.map(p => <div key={p.page}><h3>Source · Page {p.page}{p.source === "ocr" && " · OCR"}</h3><pre>{p.text || "No readable text on this page."}</pre></div>)}
      </details>
      <button onClick={() => {
        if (confirm("Delete this report and its measurements?")) save("records/"+report.id, {}, "DELETE");
      }}><Trash2 size={16}/>Delete report</button>
    </details>)}
    {printReport && createPortal(
      <section className="printReport">
        <p>MediBridge · {printReport.visit ? "Doctor visit summary" : "Report summary"}</p>
        <h1>{printReport.report.title}</h1>
        <p>Report date {printReport.report.date}</p>
        {nameFor(printReport.report) && <p>Profile · {nameFor(printReport.report)}</p>}
        <ReportReadings rows={printReport.report.rows} />
        {printReport.visit?.concerns && <><h2>Concerns</h2><p className="printedNote">{printReport.visit.concerns}</p></>}
        {printReport.visit?.questions && <><h2>Questions for your doctor</h2><p className="printedNote">{printReport.visit.questions}</p></>}
        <p>Page numbers refer to the original report. Bring the original when discussing these results with your clinician.</p>
      </section>,
      document.body,
    )}
  </>;
}

type Change = {name:string;unit:string;previous:string;current:string;change:string;percent:string|null;ranges:string[]};
type Comparison = {older:number;newer:number;changes:Change[]};

export function Compare({reports}:{reports:Report[]}) {
  const [first,setFirst] = useState(reports[1]?.id);
  const [second,setSecond] = useState(reports[0]?.id);
  const [result,setResult] = useState<Comparison>();
  const [error,setError] = useState("");
  useEffect(() => {
    if (!first || !second || first === second) return;
    let active = true;
    request<Comparison>("compare?first="+first+"&second="+second)
      .then(data => { if (active) setResult(data); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [first,second]);
  const label = (id:number) => {
    const report = reports.find(r => r.id===id);
    return report?.title+" · "+report?.date;
  };
  return <div className="left stack">
    <h1>Compare reports</h1>
    {reports.length < 2 ? <p>Save two reports with reviewed measurements to compare them here.</p> : <>
      <div className="pair">{[first,second].map((id,i) =>
        <label key={i}>Report {i+1}<select value={id} onChange={event=>{
          setResult(undefined); setError("");
          const change = i ? setSecond : setFirst;
          change(Number(event.target.value));
        }}>{reports.map(r => <option key={r.id} value={r.id}>{label(r.id)}</option>)}</select></label>)}</div>
      {first === second && <p>Choose two different reports.</p>}
      {error && <p role="alert">{error}</p>}
      {result && <>
        <p>{label(result.older)} → {label(result.newer)}</p>
        <p>Only matching test names and units appear. Check the lab methods before interpreting changes. Same-day reports use the order saved.</p>
        {!result.changes.length && <p>No matching measurements with the same units.</p>}
        {result.changes.map(c => <div className="panel" key={c.name}>
          <h2>{c.name}</h2>
          <div className="row"><b>{c.previous} → {c.current} {c.unit}</b><b>{c.change} {c.unit} {c.percent && "("+c.percent+")"}</b></div>
          <p>Ranges: {c.ranges.map(r => r || "unknown").join(" → ")}</p>
          {c.ranges[0] !== c.ranges[1] && <strong>Reference ranges differ. Review with your clinician.</strong>}
        </div>)}
      </>}
    </>}
  </div>;
}
