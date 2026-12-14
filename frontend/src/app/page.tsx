"use client";

import { Activity, Apple, ChartNoAxesCombined, ChartLine, ChevronRight, FileText, House, LogOut, Pill, UserRound, Upload, HeartPulse, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { identify, request, type Account, type Save } from "../views/client";
import ReportUpload from "../views/ReportUpload";
import { EmailLinkAction, useEmailLink } from "../views/EmailAccount";
import { PatientReports } from "../views/Family";
import { Trends } from "../views/Trends";
import { History, Compare } from "../views/History";
import { Medicines, Food, Profile } from "../views/Wellness";

const sections = [
  { name: "Overview", icon: House }, { name: "Reports", icon: FileText },
  { name: "Compare", icon: ChartNoAxesCombined }, { name: "Trends", icon: ChartLine }, { name: "Medicines", icon: Pill },
  { name: "Food assistant", icon: Apple }, { name: "Profile", icon: UserRound },
];

const tabId = crypto.randomUUID();

function syncTabs() {
  const channel = new BroadcastChannel("medibridge-account");
  channel.postMessage(tabId);
  channel.close();
}

function Brand() {
  return <div className="brand"><Activity aria-hidden="true" />MediBridge</div>;
}

function Auth({ refresh, emailAvailable }: { refresh: () => Promise<void>; emailAvailable: boolean }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset" | "email-reset">("login");
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";
  const reset = mode === "reset";
  const emailReset = mode === "email-reset";
  function changeMode(next: typeof mode) {
    setError("");
    setNotice("");
    setMode(next);
  }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      if (emailReset) {
        await request("email/recovery/request", { email: fields.email });
        setNotice("If the address belongs to a verified account, a reset link will arrive by email.");
        return;
      }
      if (reset) {
        await request("recovery/reset", { ...fields, code: String(fields.code).trim() });
        changeMode("login");
        setNotice("Password updated. Sign in with your new password.");
        return;
      }
      await request(mode, fields);
      syncTabs();
      await refresh();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth">
    <aside>
      <Brand />
      <div className="pitch">
        <h1>Your health,<br /><em>in one place.</em></h1>
        <p>Compare lab results, keep track of medicines and explore everyday food choices.</p>
        <div className="art" aria-hidden="true">
          <div className="paper">
            <HeartPulse size={36} /><b /><b />
            <div className="bars">{[25,48,34,60,54,75,90].map(n => <i key={n} style={{height:n+"%"}} />)}</div>
          </div>
          <span><Pill size={36} /></span><span><Apple size={36} /></span>
        </div>
      </div>
      <small><ShieldCheck size={18}/> Prototype · Use fictional details only</small>
    </aside>
    <div className="authBox">
      <form key={mode} className="stack" onSubmit={submit}>
        <h2>{reset || emailReset ? "Reset your password" : signup ? "Create your account" : "Welcome back"}</h2>
        <p>{emailReset ? "Enter your verified email address." : reset ? "Use the recovery code you saved from your profile." : signup ? "Set up your personal health dashboard." : "Sign in to your MediBridge account."}</p>
        {signup && <label>Full name<input name="name" required maxLength={80} autoComplete="name" placeholder="Your name" /></label>}
        <label>Email address<input name="email" required type="email" autoComplete="email" placeholder="you@example.com" /></label>
        {reset && <label>Recovery code<input name="code" required maxLength={80} autoComplete="off" spellCheck={false} /></label>}
        {!emailReset && <label>{reset ? "New password" : "Password"}<input name="password" type="password" minLength={8} maxLength={128} required autoComplete={signup || reset ? "new-password" : "current-password"} placeholder="At least 8 characters" /></label>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait…" : emailReset ? "Send reset link" : reset ? "Reset password" : signup ? "Create account" : "Sign in"}<ChevronRight /></button>
        <div className="switch authLinks">
          <button disabled={busy} type="button" onClick={() => changeMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Sign up" : "Back to sign in"}
          </button>
          {mode === "login" && <button disabled={busy} type="button" onClick={() => changeMode(emailAvailable ? "email-reset" : "reset")}>Forgot password?</button>}
          {emailReset && <button disabled={busy} type="button" onClick={() => changeMode("reset")}>Use recovery code</button>}
          {reset && emailAvailable && <button disabled={busy} type="button" onClick={() => changeMode("email-reset")}>Use email link</button>}
        </div>
      </form>
    </div>
  </div>;
}

export default function Home() {
  const [link, closeLink] = useEmailLink();
  const [emailAvailable, setEmailAvailable] = useState(false);
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [screen, setScreen] = useState("Overview");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function navigate(name: string) {
    setScreen(name);
    setError("");
    window.scrollTo(0, 0);
  }
  async function refresh() {
    const account = await request<Account>("home");
    identify(account.id);
    setUser(account);
  }
  const clear = useCallback(() => {
    identify();
    setUser(null);
    setScreen("Overview");
    setError("");
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    request<{ email_available: boolean }>("auth/options").then(options => setEmailAvailable(options.email_available)).catch(() => {});
    request<Account>("home").then(account => {
      identify(account.id);
      setUser(account);
    }).catch(() => identify()).finally(() => setLoading(false));
    window.addEventListener("signed-out", clear);
    const channel = new BroadcastChannel("medibridge-account");
    channel.onmessage = event => {
      if (event.data !== tabId) window.location.reload();
    };
    return () => {
      channel.close();
      window.removeEventListener("signed-out", clear);
    };
  }, [clear]);

  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      const date = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
      if (user.today !== date) request<Account>("home").then(setUser).catch(() => setError("Refresh to update today’s date."));
    }, 30000);
    return () => clearInterval(timer);
  }, [user]);

  const save: Save = async (path, data, method) => {
    setBusy(true);
    setError("");
    try {
      await request(path, data, method);
      if (path === "logout" || path === "account") { syncTabs(); return clear(); }
      await refresh();
      if (path === "reports") navigate("Reports");
      return true;
    } catch (cause) {
      setError((cause as Error).message);
      window.scrollTo(0, 0);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (link) return <EmailLinkAction key={link.token} link={link} close={closeLink} onReset={() => { clear(); syncTabs(); }} />;
  if (loading) return <main>Opening MediBridge…</main>;
  if (!user) return <Auth refresh={refresh} emailAvailable={emailAvailable} />;
  const taken = user.medicines.filter(m => m.days.includes(user.today)).length;
  return <>
    <header><div className="bar">
      <Brand />
      <button className="avatar" onClick={() => navigate("Profile")}>{user.name.slice(0,1).toUpperCase()}</button>
      <button onClick={() => save("logout", {})} disabled={busy}><LogOut size={18}/>Sign out</button>
    </div></header>
    <div className="workspace">
      <nav>{sections.map(({name,icon:Icon}) =>
        <button key={name} aria-current={screen === name ? "page" : undefined} onClick={() => navigate(name)}><Icon size={20}/>{name}</button>
      )}</nav>
      <main className="workspaceMain">
        {error && <p role="alert">{error}</p>}
        <fieldset disabled={busy}>
          {screen === "Overview" && <div className="left">
            <p className="eyebrow">{new Date(user.today+"T12:00:00").toLocaleDateString("en-IN", { weekday:"long", day:"numeric", month:"long" })}</p>
            <h1>Hello, {user.name.split(" ")[0]}</h1>
            <div className="hero">
              <div><h2>Lab reports</h2><p>{user.reports.length ? user.reports.length + " saved · Latest from " + user.reports[0].date : "Upload your first report to start a history."}</p></div>
              <button className="primary" onClick={() => navigate("Upload")}><Upload />Upload report</button>
            </div>
            <div className="shortcuts">
              <button onClick={() => navigate("Medicines")}><Pill/><strong>Today’s medicines</strong>{taken} of {user.medicines.length} logged</button>
              <button onClick={() => navigate("Compare")}><ChartNoAxesCombined/><strong>Compare reports</strong>Review changes by date</button>
              <button onClick={() => navigate("Food assistant")}><Apple/><strong>Food assistant</strong>Ask about everyday meals</button>
            </div>
            <h2>Recent reports</h2>
            <History user={user} save={save} recent />
          </div>}
          {screen === "Upload" && <ReportUpload family={user.family} today={user.today} save={save} />}
          {screen === "Reports" && <div className="left"><div className="row"><h1>Reports</h1><button className="primary" onClick={() => navigate("Upload")}><Upload />Upload report</button></div><History user={user} save={save}/></div>}
          {screen === "Compare" && <PatientReports user={user} render={reports => <Compare reports={reports} />} />}
          {screen === "Trends" && <PatientReports user={user} render={reports => <Trends reports={reports} />} />}
          {screen === "Medicines" && <Medicines user={user} save={save}/>}
          {screen === "Food assistant" && <Food />}
          {screen === "Profile" && <Profile user={user} save={save} emailAvailable={emailAvailable} />}
        </fieldset>
        <footer>Demo · Use fictional information only. For education and tracking, not diagnosis or treatment.</footer>
      </main>
    </div>
  </>;
}
