"use client";

import { useEffect, useState } from "react";

export default function Home() {
  const [status, setStatus] = useState("Checking API…");
  const [file, setFile] = useState("");

  async function checkApi() {
    try {
      const response = await fetch("http://127.0.0.1:8000/api/v1/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error();
      return "API connected";
    } catch {
      return "API offline";
    }
  }

  useEffect(() => {
    let active = true;
    checkApi().then(result => {
      if (active) setStatus(result);
    });
    return () => { active = false; };
  }, []);

  return (
    <main>
      <header>
        <strong>MediBridge</strong>
        <span role="status">{status}</span>
        {status === "API offline" && (
          <button onClick={() => checkApi().then(setStatus)}>Retry</button>
        )}
      </header>
      <section>
        <small>LOCAL DEMO</small>
        <h1>Choose a sample report</h1>
        <p>Use a fictional CBC report from the samples folder. The file stays on your device.</p>
        <label htmlFor="report">Select a PDF</label>
        <input id="report" type="file" accept="application/pdf,.pdf"
          onChange={event => setFile(event.target.files?.[0]?.name ?? "")} />
        <p role="status">{file && "Selected locally. Upload and analysis are planned for the next steps."}</p>
      </section>
    </main>
  );
}
