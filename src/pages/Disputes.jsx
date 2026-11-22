import { useEffect, useState } from "react";
import { api, getAdminCode } from "../api";
import { formatDate } from "../format";
import { SessionLink } from "../components/RecordLink";

export default function Disputes() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [sessionCode, setSessionCode] = useState("");
  const [description, setDescription] = useState("");
  const [staffCodes, setStaffCodes] = useState("");
  const [raising, setRaising] = useState(false);

  async function load() {
    setRows(await api("/admin/disputes"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  async function raise(event) {
    event.preventDefault();
    setRaising(true);
    setError("");
    setNotice("");
    try {
      await api("/admin/disputes", {
        method: "POST",
        body: {
          code: getAdminCode(),
          ss: sessionCode.trim(),
          description: description.trim(),
          assigned_staff: staffCodes.split(",").map((code) => code.trim()).filter(Boolean)
        }
      });
      setSessionCode("");
      setDescription("");
      setStaffCodes("");
      setNotice("Dispute raised.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setRaising(false);
    }
  }

  function replaceRow(next) {
    setRows((list) => list.map((row) => (row.id === next.id ? next : row)));
  }

  return (
    <section>
      <header className="page-head">
        <h1>Disputes</h1>
        <p>Open the session link to review payments and therapists.</p>
      </header>
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="notice">{notice}</p> : null}
      <form className="panel" onSubmit={raise}>
        <h2>Raise a dispute</h2>
        <label>
          Session code
          <input value={sessionCode} onChange={(event) => setSessionCode(event.target.value)} required />
        </label>
        <label>
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} required />
        </label>
        <label>
          Assigned staff codes
          <input value={staffCodes} onChange={(event) => setStaffCodes(event.target.value)} placeholder="Optional, comma separated" />
        </label>
        <button type="submit" disabled={raising}>Raise dispute</button>
      </form>
      {loading ? <p className="muted">Loading disputes…</p> : null}
      {rows.map((dispute) => (
        <DisputeCard key={dispute.id} dispute={dispute} onChange={replaceRow} onError={setError} onNotice={setNotice} />
      ))}
      {!loading && rows.length === 0 ? <p className="muted">No disputes.</p> : null}
    </section>
  );
}

function DisputeCard({ dispute, onChange, onError, onNotice }) {
  const [description, setDescription] = useState(dispute.description || "");
  const [resolution, setResolution] = useState(dispute.resolution?.text || "");
  const [resolutionImages, setResolutionImages] = useState([]);
  const [name, setName] = useState("");
  const [therapistCode, setTherapistCode] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");

  useEffect(() => {
    setDescription(dispute.description || "");
    setResolution(dispute.resolution?.text || "");
  }, [dispute.id, dispute.description, dispute.resolution?.text]);

  async function run(key, action, message) {
    setBusy(key);
    onError("");
    onNotice("");
    try {
      const next = await action();
      onChange(next);
      onNotice(message);
      return true;
    } catch (err) {
      onError(err.message);
      return false;
    } finally {
      setBusy("");
    }
  }

  function saveDescription(event) {
    event.preventDefault();
    run("description", () => api(`/admin/disputes/${dispute.id}`, {
      method: "PATCH",
      body: { code: getAdminCode(), description }
    }), "Description saved.");
  }

  function resolve(event) {
    event.preventDefault();
    run("resolve", () => {
      if (resolutionImages.length) {
        const form = new FormData();
        form.append("code", getAdminCode());
        form.append("resolution[text]", resolution);
        (dispute.resolution?.image_urls || []).forEach((url) => form.append("resolution[image_urls][]", url));
        resolutionImages.forEach((file) => form.append("images[]", file));
        return api(`/admin/disputes/${dispute.id}/resolve`, { method: "PATCH", form });
      }
      return api(`/admin/disputes/${dispute.id}/resolve`, {
        method: "PATCH",
        body: { code: getAdminCode(), resolution: { text: resolution, image_urls: dispute.resolution?.image_urls || [] } }
      });
    }, "Dispute resolved.").then((ok) => {
      if (ok) setResolutionImages([]);
    });
  }

  function addThread(event) {
    event.preventDefault();
    run("thread", () => {
      if (image) {
        const form = new FormData();
        form.append("th", therapistCode.trim());
        form.append("thread[name]", name.trim());
        form.append("thread[text]", text.trim());
        form.append("image", image);
        return api(`/admin/disputes/${dispute.id}/thread`, { method: "POST", form });
      }
      return api(`/admin/disputes/${dispute.id}/thread`, {
        method: "POST",
        body: { th: therapistCode.trim(), thread: { name: name.trim(), text: text.trim() } }
      });
    }, "Thread added.").then((ok) => {
      if (!ok) return;
      setText("");
      setImage(null);
    });
  }

  function saveThread(index) {
    const draft = drafts[index] ?? dispute.thread[index]?.text ?? "";
    run(`thread-${index}`, () => api(`/admin/disputes/${dispute.id}/thread/${index}`, {
      method: "PATCH",
      body: { code: getAdminCode(), thread: { text: draft } }
    }), "Thread updated.");
  }

  function deleteThread(index) {
    if (!window.confirm("Delete this thread message?")) return;
    run(`delete-${index}`, () => api(`/admin/disputes/${dispute.id}/thread/${index}`, {
      method: "DELETE",
      body: { code: getAdminCode() }
    }), "Thread deleted.");
  }

  const thread = Array.isArray(dispute.thread) ? dispute.thread : [];
  const images = Array.isArray(dispute.resolution?.image_urls) ? dispute.resolution.image_urls : [];

  return (
    <article className="panel">
      <div className="section-head">
        <h2>{dispute.client_name || "Dispute"}</h2>
        {dispute.resolved ? <span className="pill">Resolved</span> : <span className="pill disputed">Open</span>}
      </div>
      <p>Session <SessionLink code={dispute.session_code} /></p>
      <p className="muted">{formatDate(dispute.created_at)}</p>
      {dispute.assigned_staff?.length ? (
        <p>Assigned: {dispute.assigned_staff.map((staff) => staff.work_name).filter(Boolean).join(", ")}</p>
      ) : <p className="muted">No assigned staff.</p>}

      <form className="edit-form" onSubmit={saveDescription}>
        <label>
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} required />
        </label>
        <button type="submit" disabled={busy === "description"}>Save description</button>
      </form>

      <section>
        <h3>Resolution</h3>
        {dispute.resolution?.text ? <p className="preserve">{dispute.resolution.text}</p> : <p className="muted">Not resolved.</p>}
        {images.length ? (
          <div className="dispute-images">
            {images.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="" /></a>)}
          </div>
        ) : null}
        <form className="edit-form" onSubmit={resolve}>
          <label>
            Resolution
            <textarea value={resolution} onChange={(event) => setResolution(event.target.value)} />
          </label>
          <label>
            Images
            <input type="file" accept="image/*" multiple onChange={(event) => setResolutionImages(Array.from(event.target.files || []))} />
          </label>
          <button type="submit" disabled={busy === "resolve"}>Resolve</button>
        </form>
      </section>

      <section>
        <h3>Thread</h3>
        {thread.length ? thread.map((entry, index) => (
          <div className="note" key={`${entry.datetime || "thread"}-${index}`}>
            <strong>{entry.name || "Staff"}</strong>
            <span className="muted">{formatDate(entry.datetime)}</span>
            <p className="preserve">{entry.text}</p>
            {entry.image_url ? (
              <div className="dispute-images">
                <a href={entry.image_url} target="_blank" rel="noreferrer"><img src={entry.image_url} alt="" /></a>
              </div>
            ) : null}
            <label>
              Edit message
              <textarea
                value={drafts[index] ?? entry.text}
                onChange={(event) => setDrafts((current) => ({ ...current, [index]: event.target.value }))}
              />
            </label>
            <div className="form-actions">
              <button type="button" disabled={busy === `thread-${index}`} onClick={() => saveThread(index)}>Save</button>
              <button type="button" className="ghost" disabled={busy === `delete-${index}`} onClick={() => deleteThread(index)}>Delete</button>
            </div>
          </div>
        )) : <p className="muted">No thread messages.</p>}
        <form className="edit-form" onSubmit={addThread}>
          <label>
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label>
            Therapist code
            <input value={therapistCode} onChange={(event) => setTherapistCode(event.target.value)} required />
          </label>
          <label>
            Message
            <textarea value={text} onChange={(event) => setText(event.target.value)} required />
          </label>
          <label>
            Image
            <input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} />
          </label>
          <button type="submit" disabled={busy === "thread"}>Add to thread</button>
        </form>
      </section>
    </article>
  );
}
