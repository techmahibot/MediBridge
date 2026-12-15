import {
  ArrowDownUp, ArrowRight, CalendarDays, ChartLine, Check, ChevronRight, FileChartColumn, FileText,
  FlaskConical, Pill, Upload, Users,
} from "lucide-react";
import type { Account, Save } from "./client";
import type { Screen } from "./Workspace";

const reportDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

export function Dashboard({ user, go, openReport, openSamples, save }: {
  user: Account; go: (screen: Screen) => void; openReport: (id: number) => void;
  openSamples: () => void; save: Save;
}) {
  const taken = user.medicines.filter(med => med.days.includes(user.today)).length;
  const todayDisplay = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(user.today));
  const medicineList = [...user.medicines].sort((a, b) =>
    Number(a.days.includes(user.today)) - Number(b.days.includes(user.today)) || a.time.localeCompare(b.time),
  );
  const metrics = [
    { label: "Saved reports", value: String(user.reports.length), icon: FileText, tone: "mint", destination: "Reports" as const },
    { label: "Medicines logged today", value: taken + " / " + user.medicines.length, icon: Pill, tone: "peach", destination: "Medicines" as const },
    { label: "Family profiles", value: String(user.family.length), icon: Users, tone: "lilac", destination: "Profile" as const },
  ];

  return <div className="dashboard">
    <div className="dashboardGreeting">
      <p><CalendarDays size={16} />{todayDisplay}</p>
      <h1>Hello, {user.name.trim().split(/\s+/)[0]}</h1>
    </div>

    <section className="reportBanner" aria-labelledby="banner-title">
      <div>
        <h2 id="banner-title">Review your lab results</h2>
        <p>Upload a PDF to check its readings against the lab’s printed ranges, then save it to your history.</p>
        <div className="bannerActions">
          <button className="primary" onClick={() => go("Upload")}><Upload size={18} />Upload report</button>
          <button className="bannerSecondary" onClick={openSamples}><FlaskConical size={18} />Try a sample</button>
        </div>
      </div>
      <div className="bannerArtwork" aria-hidden="true"><div><FileChartColumn /></div></div>
    </section>

    <div className="dashboardMetrics" aria-label="Workspace summary">
      {metrics.map(({ label, value, icon: Icon, tone, destination }) => (
        <button key={label} className="metricCard" onClick={() => go(destination)}>
          <span className={"dashboardIcon " + tone}><Icon size={21} aria-hidden="true" /></span>
          <span><strong>{value}</strong><small>{label}</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      ))}
    </div>

    <div className="dashboardColumns">
      <section className="dashCard" aria-labelledby="recent-report-title">
        <div className="dashCardHead"><h2 id="recent-report-title">Recent reports</h2>
          <button className="dashLink" onClick={() => go("Reports")}>View all <ArrowRight size={16} /></button>
        </div>
        {user.reports.length ? <ul className="dashboardList">
          {user.reports.slice(0, 4).map(report => {
            const person = user.family.find(member => member.id === report.family_id)?.name;
            return <li key={report.id}>
              <button className="reportListItem" onClick={() => openReport(report.id)}>
                <span className="dashboardIcon mint"><FileText size={18} /></span>
                <span><strong>{report.title}</strong><small>{reportDate.format(new Date(report.date))}
                  {person ? " · " + person : ""} · {report.rows.length} {report.rows.length === 1 ? "reading" : "readings"}</small></span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </li>;
          })}
        </ul> : <div className="dashEmpty">
          <span className="dashboardIcon mint"><FileText size={22} /></span>
          <strong>No saved reports yet</strong><p>Save a reviewed PDF to start your report history.</p>
          <button className="dashLink" onClick={openSamples}>Explore sample reports <ArrowRight size={16} /></button>
        </div>}
      </section>

      <section className="dashCard" aria-labelledby="dashboard-medicines">
        <div className="dashCardHead"><h2 id="dashboard-medicines">Today’s medicines</h2>
          <button className="dashLink" onClick={() => go("Medicines")}>Manage <ArrowRight size={16} /></button>
        </div>
        {medicineList.length ? <>
          <div className="medProgress">
            <span>{taken} of {medicineList.length} logged</span>
            <progress aria-label="Medicines logged today" value={taken} max={medicineList.length} />
          </div>
          <ul className="dashboardList">
            {medicineList.slice(0, 4).map(medicine => {
              const checked = medicine.days.includes(user.today);
              return <li className="quickMedicine" key={medicine.id}>
                <div><strong>{medicine.name}</strong><small>{clock.format(new Date(user.today + "T" + medicine.time + ":00Z"))} IST</small></div>
                <button className={checked ? "checkIn isTaken" : "checkIn"} aria-pressed={checked}
                  aria-label={checked ? "Undo check-in for " + medicine.name : "Mark " + medicine.name + " as taken"}
                  onClick={() => { void save("medicines/" + medicine.id, { day: user.today, taken: !checked }, "PUT"); }}>
                  <Check size={17} aria-hidden="true" />{checked ? "Logged" : "Log taken"}
                </button>
              </li>;
            })}
          </ul>
        </> : <div className="dashEmpty">
          <span className="dashboardIcon peach"><Pill size={21} /></span>
          <strong>No medicines to check in</strong><p>Add a medicine to track the days you take it.</p>
          <button className="dashLink" onClick={() => go("Medicines")}>Add a medicine <ArrowRight size={16} /></button>
        </div>}
      </section>
    </div>
    <div className="dashTools">
      <button className="dashLink" onClick={() => go("Compare")}><ArrowDownUp size={17} />Compare two reports <ChevronRight size={15} /></button>
      <button className="dashLink" onClick={() => go("Trends")}><ChartLine size={17} />Explore report trends <ChevronRight size={15} /></button>
    </div>
  </div>;
}
