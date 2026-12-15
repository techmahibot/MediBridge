import { Search, Upload, X } from "lucide-react";
import { useState } from "react";
import { History } from "./History";
import { reportMatches } from "./Workspace";
import type { Account, Save } from "./client";

export function ReportLibrary({ user, save, upload, openSamples, focusedReport }: {
  user: Account; save: Save; upload: () => void; openSamples: () => void; focusedReport?: number;
}) {
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState("all");
  const [range, setRange] = useState("all");
  const reports = user.reports.filter(report => {
    if (person !== "all" && (report.family_id?.toString() ?? "me") !== person) return false;
    if (range === "outside" && !report.rows.some(row => row.status === "above" || row.status === "below")) return false;
    if (range === "unknown" && !report.rows.some(row => !row.status || row.status === "unknown")) return false;
    return reportMatches(report, query.trim().toLowerCase());
  });
  const hasFilters = !!query || person !== "all" || range !== "all";
  function reset() {
    setQuery("");
    setPerson("all");
    setRange("all");
  }

  return <section className="stack reportsPage">
    <div className="row"><h1>Reports</h1><button className="primary" onClick={upload}><Upload size={18} />Upload report</button></div>
    {user.reports.length === 0 ? <div className="dashCard dashEmpty">
      <strong>No reports in your library</strong>
      <p>Upload a PDF, or use a sample to see how report review works.</p>
      <button className="dashLink" onClick={openSamples}>Explore sample reports</button>
    </div> : <>
      <div className="libraryFilters">
        <label>Search reports
          <span className="librarySearch"><Search size={18} aria-hidden="true" /><input type="search" value={query}
            onChange={event => setQuery(event.target.value)} placeholder="Report, date or test name" /></span>
        </label>
        {user.family.length > 0 && <label>Person<select value={person} onChange={event => setPerson(event.target.value)}>
          <option value="all">Everyone</option>
          <option value="me">Me</option>
          {user.family.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
        </select></label>}
        <label>Range status<select value={range} onChange={event => setRange(event.target.value)}>
          <option value="all">All reports</option>
          <option value="outside">Has an out-of-range reading</option>
          <option value="unknown">Has an unassessable reading</option>
        </select></label>
      </div>
      <div className="row libraryCount"><p role="status">{reports.length} {reports.length === 1 ? "report" : "reports"}</p>
        {hasFilters && <button className="dashLink" onClick={reset}><X size={16} />Clear filters</button>}
      </div>
      {reports.length ? <History user={user} save={save} reports={reports} focusedReport={focusedReport} /> :
        <p>No reports match these filters.</p>}
    </>}
  </section>;
}
