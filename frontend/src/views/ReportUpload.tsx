import { useState, type FormEvent } from "react";

type ReportPage = { page: number; text: string };

function validateFile(file: File | null) {
  if (!file) return "";
  if (file.type !== "application/pdf") return "Choose a PDF file.";
  if (!file.size) return "The file is empty. Choose another PDF.";
  if (file.size > 10 * 1024 * 1024) return "Choose a PDF of 10 MB or less.";
  return "";
}

export default function ReportUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<ReportPage[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const validationError = validateFile(file);

  function selectFile(next: File | null) {
    setFile(next);
    setPages([]);
    setError("");
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || validationError || busy) return;
    setPages([]);
    setError("");
    setBusy(true);
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("http://127.0.0.1:8000/api/v1/reports/upload", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(typeof result.detail === "string" ? result.detail : "Could not read this PDF.");
        return;
      }
      setPages(result.pages);
    } catch {
      setError("Could not reach the local server. Check the backend and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <small>LOCAL DEMO</small>
      <h1>Read a sample report</h1>
      <p>Choose a fictional report from the samples folder to see the text on each page.</p>
      <form onSubmit={upload} onReset={() => selectFile(null)}>
        <label htmlFor="report">Text-based PDF · Up to 10 MB</label>
        <input id="report" type="file" accept="application/pdf,.pdf" disabled={busy}
          onChange={event => selectFile(event.target.files?.[0] ?? null)} />
        <div className="actions">
          <button disabled={busy || !file || Boolean(validationError)}>
            {busy ? "Reading PDF…" : "Upload and extract"}
          </button>
          <button className="clear" type="reset" disabled={busy || !file}>Clear</button>
        </div>
      </form>
      {(validationError || error) && <p role="alert">{validationError || error}</p>}
      <div aria-live="polite">
        {pages.length > 0 && <h2>Extracted text</h2>}
        {pages.map(({ page, text }) => (
          <article key={page}>
            <h3>Page {page}</h3>
            <pre>{text.trim() ? text : "No selectable text on this page."}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}
