"use client";

import ReportUpload from "../views/ReportUpload";
import { useEffect, useState } from "react";

export default function Home() {
  const [status, setStatus] = useState("Checking API…");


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
      <ReportUpload />
    </main>
  );
}
