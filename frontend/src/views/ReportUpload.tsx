import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, ClipboardList, Copy, FileQuestion,
  FileText, FolderOpen, HeartPulse, ScanLine, LoaderCircle, PencilLine, ShieldCheck, Upload, X,
} from "lucide-react";

import { ReportSummary } from "./ReportSummary";
import { Review } from "./History";
import { request, type FamilyMember, type Row, type RangeStatus, type Page as ReportPage, type Save } from "./client";

const samples = [
  { name: "05-lipid-table.pdf", title: "Lipid panel table", description: "Labelled PDF columns", icon: ClipboardList },
  { name: "04-scanned-cbc.pdf", title: "Scanned CBC", description: "Image-only PDF · OCR", icon: ScanLine },
  { name: "01-standard.pdf", title: "Standard CBC", description: "Complete blood count", icon: ClipboardList },
  { name: "02-missing-range.pdf", title: "Missing range", description: "Blank reference range", icon: FileQuestion },
  { name: "03-typo.pdf", title: "Value typo", description: "Incorrect decimal placement", icon: PencilLine },
];

const maxUploadMB = process.env.NEXT_PUBLIC_HOSTED === "1" ? 4 : 10;

function validateFile(file: File) {
  if (file.type !== "application/pdf") return "Choose a PDF file.";
  if (!file.size) return "The file is empty. Choose another PDF.";
  if (file.size > maxUploadMB * 1024 * 1024) return `Choose a PDF of ${maxUploadMB} MB or less.`;
  return "";
}

export default function ReportUpload({today, save, family, focusSamples = false}: {today:string; save:Save; family:FamilyMember[]; focusSamples?: boolean}) {
  const [rows,setRows] = useState<Row[]>([]);
  const [preview, setPreview] = useState<{rows: Row[]; statuses?: RangeStatus[]}>();
  useEffect(() => {
    if (!rows.length) return;
    let active = true;
    const timer = setTimeout(() => {
      request<RangeStatus[]>("reports/range-check", rows)
        .then(statuses => { if (active) setPreview({rows:rows, statuses}); })
        .catch(() => { if (active) setPreview({rows:rows}); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [rows]);

  const picker = useRef<HTMLInputElement>(null);
  const sampleList = useRef<HTMLElement>(null);
  const [rotation, setRotation] = useState("0");
  const [acknowledged, setAcknowledged] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<ReportPage[]>([]);
  const [sourcePage, setSourcePage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [original, setOriginal] = useState("");
  const [copyStatus, setCopyStatus] = useState("Copy text");
  const [activeTab, setActiveTab] = useState<"summary" | "readings" | "source">("summary");

  useEffect(() => {
    if (original) return () => URL.revokeObjectURL(original);
  }, [original]);

  useEffect(() => {
    if (!focusSamples) return;
    sampleList.current?.focus({ preventScroll: true });
    sampleList.current?.scrollIntoView({ block: "start" });
  }, [focusSamples]);

  function reset() {
    setActiveTab("summary");
    setRows([]);
    setOriginal("");
    setFile(null);
    setAcknowledged(false);
    setRotation("0");
    setPages([]);
    setSourcePage(1);
    setError("");
    setCopyStatus("Copy text");
  }

  function select(files: FileList | null) {
    if (!files?.length || busy) return;
    reset();
    if (files.length > 1) return setError("Choose one PDF at a time.");
    const problem = validateFile(files[0]);
    if (problem) return setError(problem);
    setFile(files[0]);
  }

  async function extract(source: File | string) {
    if (busy || (typeof source !== "string" && !acknowledged)) return;
    setError("");
    setBusy(true);
    try {
      let pdf: File;
      if (typeof source === "string") {
        const sample = await fetch("/api/sample?name=" + source);
        if (!sample.ok) throw new Error("Sample unavailable");
        pdf = new File([await sample.blob()], source, { type: "application/pdf" });
        setFile(pdf);
      } else {
        pdf = source;
      }
      const body = new FormData();
      body.append("file", pdf);
      body.append("acknowledged", "true");
      if (typeof source !== "string") body.append("rotation", rotation);
      const result = await request<{pages:ReportPage[];rows:Row[]}>("reports/upload", body);
      setRows(result.rows);
      setActiveTab("summary");
      setOriginal(URL.createObjectURL(pdf));
      setPages(result.pages);
      window.scrollTo(0, 0);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(pages.map(page => page.text).join("\n"));
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Select text to copy manually");
    }
  }

  if (pages.length) {
    const current = pages.find(page => page.page === sourcePage) ?? pages[0];
    return <section className="results">
      <button className="dashLink" onClick={reset}><ArrowLeft size={18} /> New report</button>
      <h1>Review your report</h1>
      <div className="summary">
        <FileText /><span>{file?.name} · {pages.length} {pages.length === 1 ? "page" : "pages"}</span>
        <button onClick={copyText}>{copyStatus === "Copied" ? <Check /> : <Copy />} {copyStatus}</button>
      </div>
      {original && <p className="reviewJump"><a href={original} target="_blank" rel="noreferrer">Open original PDF</a></p>}
      <div className="reportTabs" role="tablist" aria-label="Report details">
        {([["summary","Summary"],["readings","Review readings"],["source","Extracted text"]] as const).map(([tab,label]) =>
          <button key={tab} role="tab" id={"report-tab-"+tab} aria-selected={activeTab===tab}
            aria-controls={"report-panel-"+tab} tabIndex={activeTab===tab?0:-1}
            onKeyDown={event => {
              const tabs = ["summary", "readings", "source"] as const;
              const index = tabs.indexOf(tab);
              const next = { ArrowRight: (index + 1) % 3, ArrowLeft: (index + 2) % 3, Home: 0, End: 2 }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              setActiveTab(tabs[next]);
              document.getElementById("report-tab-" + tabs[next])?.focus();
            }}
            className={activeTab===tab?"active":""} onClick={()=>setActiveTab(tab)}>{label}</button>)}
      </div>
      <section id="report-panel-summary" role="tabpanel" aria-labelledby="report-tab-summary" hidden={activeTab!=="summary"} className="reportSummaryPanel">
        {!rows.length ? <p>No readings detected. Check the extracted text or add a measurement manually.</p>
          : preview?.rows !== rows ? <p role="status">Checking lab ranges…</p>
          : preview.statuses ? <ReportSummary rows={rows.map((row, i) => ({...row, status: preview.statuses?.[i]}))} />
          : <p role="alert">Range check unavailable. Review your values and try editing a reading to retry.</p>}
        {pages.some(page => page.source==="ocr") && <p className="reviewCallout">Some text came from a scan. Double-check values, decimals, units and ranges against the original PDF.</p>}
        {pages.some(page => page.source==="unreadable") && <p className="reviewCallout">Some pages had no readable text. Open the original PDF and check those pages.</p>}
        <button className="primary" onClick={() => {
          setActiveTab("readings");
          document.getElementById("report-tab-readings")?.focus();
        }}>Review and save <ArrowRight size={18}/></button>
      </section>
      <section id="report-panel-readings" role="tabpanel" aria-labelledby="report-tab-readings" hidden={activeTab!=="readings"} className="reviewEditor">
        <Review setValues={setRows} preview={preview} family={family} today={today} save={save} rows={rows} pages={pages} title={file?.name ?? "Report"} />
      </section>
      <section id="report-panel-source" role="tabpanel" aria-labelledby="report-tab-source" hidden={activeTab!=="source"} className="sourcePanel">
        <h2 id="source-heading">Extracted text</h2>
        {pages.length > 1 && <label>Source page<select value={current.page} onChange={event => setSourcePage(Number(event.target.value))}>
          {pages.map(page => <option key={page.page} value={page.page}>Page {page.page}</option>)}
        </select></label>}
        <h3>Page {current.page}{current.source === "ocr" && " · OCR"}{current.source === "unreadable" && " · No readable text"}</h3>
        <pre tabIndex={0}>{current.text.trim() ? current.text : "Check the original PDF for this page."}</pre>
      </section>
    </section>;
  }

  return (
    <>
      <h1>Upload a lab report</h1>
      <p className="intro">Extract text from a PDF and review it page by page.</p>
      <section aria-busy={busy} className={dragging ? "drop active" : "drop"}
        onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          select(event.dataTransfer.files);
        }}>
        <input ref={picker} type="file" accept="application/pdf,.pdf" hidden
          onChange={event => { select(event.target.files); event.target.value = ""; }} />
        <div className="illustration" aria-hidden="true">
          <div className="sheet"><HeartPulse size={29} /><i /><i /></div>
          <div className="uploadIcon"><Upload size={20} /></div>
        </div>
        <h2>{file ? file.name : "Drag and drop your PDF here"}</h2>
        <p>{file ? Math.ceil(file.size / 1024) + " KB · PDF" : `PDF · Up to ${maxUploadMB} MB`}</p>
        {file && <label className="scanRotation">Scan rotation<select value={rotation} disabled={busy}
          onChange={event => setRotation(event.target.value)}>
          <option value="0">Use original orientation</option>
          <option value="90">Rotate clockwise 90°</option>
          <option value="180">Rotate 180°</option>
          <option value="270">Rotate counterclockwise 90°</option>
        </select></label>}
        {file && <label className="check uploadConsent">
          <input type="checkbox" checked={acknowledged} disabled={busy} onChange={event => setAcknowledged(event.target.checked)} />
          I agree to send this PDF to MediBridge to extract its text.
        </label>}
        <div className="actions">
          <button className="primary" disabled={busy || Boolean(file && !acknowledged)}
            onClick={() => file ? extract(file) : picker.current?.click()}>
            {busy ? <><LoaderCircle className="spin" /> Reading PDF…</> :
              file ? <>Upload and extract <ArrowRight /></> : <><FolderOpen /> Browse files</>}
          </button>
          {file && <button disabled={busy} onClick={reset}><X size={17} /> Clear</button>}
        </div>
      </section>
      {busy && <p className="uploadStatus" role="status">Reading your PDF. Scanned pages can take a little longer.</p>}
      {error && <p role="alert">{error}</p>}
      <p className="privacy"><ShieldCheck size={17} /> Use fictional reports only.</p>
      <section className="samples" ref={sampleList} tabIndex={-1} aria-label="Sample reports">
        <h2>Try a sample report</h2>
        <p>Opening a sample sends its fictional PDF for text extraction.</p>
        <div className="cards">
          {samples.map(({ name, title, description, icon: Icon }) => (
            <button key={name} disabled={busy} onClick={() => extract(name)}>
              <span className="tile"><Icon size={23} /></span>
              <span><strong>{title}</strong>{description}</span>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
