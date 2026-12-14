import { useEffect, useState, type FormEvent } from "react";
import { ReportReadings } from "./History";
import { request, type Report, type FamilyMember } from "./client";

type Grant = { profile_id: number; viewer_id: number; email: string };
type SharedProfile = { id: number; name: string; shared_by: string };
type Sharing = { outgoing: Grant[]; incoming: SharedProfile[] };

function SharedReports({ profile }: { profile: SharedProfile }) {
  const [reports, setReports] = useState<Omit<Report, "pages">[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    function load() {
      request<Omit<Report, "pages">[]>("family/shared/" + profile.id + "/reports").then(data => {
        if (active) {
          setError("");
          setReports(data);
        }
      }).catch(cause => {
        if (active) {
          setReports(undefined);
          setError(cause.message);
        }
      });
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [profile.id]);

  return <section className="stack" aria-label={profile.name + " shared reports"}>
    {error && <p role="alert">{error}</p>}
    {!reports && !error && <p>Loading shared reports…</p>}
    {reports?.length === 0 && <p>This profile has no shared reports yet.</p>}
    {reports?.map(report => <details key={report.id} className="panel">
      <summary>{report.title} · {report.date}</summary>
      <ReportReadings rows={report.rows} />
    </details>)}
  </section>;
}

export function FamilySharing({ members, verified }: { members: FamilyMember[]; verified: boolean }) {
  const [sharing, setSharing] = useState<Sharing>();
  const [opened, setOpened] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    request<Sharing>("family/sharing").then(data => {
      if (active) setSharing(data);
    }).catch(cause => {
      if (active) setError(cause.message);
    });
    return () => { active = false; };
  }, [members]);

  async function update(path: string, method: "PUT" | "DELETE", data?: object) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(path, data, method);
      setSharing(await request<Sharing>("family/sharing"));
      setNotice(method === "PUT" ? "Read-only access granted." : "Access removed.");
      return true;
    } catch (cause) {
      setError((cause as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const path = "family/" + Number(fields.get("member")) + "/shares";
    if (await update(path, "PUT", { email: fields.get("email"), consent: fields.get("consent") === "on" })) {
      form.reset();
    }
  }

  return <section className="stack panel" aria-labelledby="family-sharing">
    <h2 id="family-sharing">Family sharing</h2>
    {!verified ? <p>Verify your email before sharing a family profile.</p> :
      members.length === 0 ? <p>Add a family profile to share its reviewed report readings.</p> : (
        <form className="stack" onSubmit={grant}>
          <label>Family profile<select name="member" required disabled={busy}>
            <option value="">Choose a profile</option>
            {members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select></label>
          <label>Recipient’s verified email<input type="email" name="email" required maxLength={254} disabled={busy} /></label>
          <label className="check"><input type="checkbox" name="consent" required disabled={busy} />
            I agree to share this profile’s current and future reviewed report readings with this account.
          </label>
          <button className="primary" disabled={busy}>Grant read-only access</button>
        </form>
    )}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {!sharing && !error && <p>Loading sharing settings…</p>}
    {!!sharing?.outgoing.length && <>
      <h3>People with access</h3>
      {sharing.outgoing.map(grant => <div className="readingResult" key={grant.profile_id + "/" + grant.viewer_id}>
        <span>{members.find(member => member.id === grant.profile_id)?.name} · {grant.email}</span>
        <button disabled={busy} onClick={() => update("family/" + grant.profile_id + "/shares/" + grant.viewer_id, "DELETE")}>
          Revoke access
        </button>
      </div>)}
    </>}
    {!!sharing?.incoming.length && <>
      <h3>Shared with you</h3>
      {sharing.incoming.map(profile => <div key={profile.id} className="stack">
        <div className="row">
          <strong>{profile.name} · Shared by {profile.shared_by}</strong>
          <button onClick={() => setOpened(opened === profile.id ? undefined : profile.id)} aria-expanded={opened === profile.id}>
            {opened === profile.id ? "Hide shared reports" : "View shared reports"}
          </button>
          <button disabled={busy} onClick={async () => {
            if (await update("family/shared/" + profile.id, "DELETE")) setOpened(undefined);
          }}>Leave shared profile</button>
        </div>
        {opened === profile.id && <SharedReports profile={profile} />}
      </div>)}
    </>}
  </section>;
}
