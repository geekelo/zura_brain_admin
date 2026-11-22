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
  const [addOpen, setAddOpen] = useState(false);
  const [focus, setFocus] = useState(null);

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
      setAddOpen(false);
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

  const openRows = rows.filter((row) => !row.resolved);
  const resolvedRows = rows.filter((row) => row.resolved);
  const focused = rows.find((row) => row.id === focus?.id) || null;

  return (
    <section className="dispute-page">
      <header className="page-head">
        <h1>Disputes</h1>
        <p>Review open disputes, follow the thread, and record a resolution.</p>
      </header>
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="notice">{notice}</p> : null}
      {loading ? <p className="muted">Loading disputes…</p> : null}
      {!loading && focused ? (
        <DisputeCard
          dispute={focused}
          mode={focus.view}
          onMode={(view) => setFocus({ id: focused.id, view })}
          onBack={() => setFocus(null)}
          onChange={replaceRow}
          onError={setError}
          onNotice={setNotice}
        />
      ) : null}
      {!loading && !focused ? (
        <>
          <DisputeGroup
            title="Open"
            rows={openRows}
            empty="No open disputes."
            onOpen={(dispute, view) => setFocus({ id: dispute.id, view })}
          />
          <DisputeGroup
            title="Resolved"
            rows={resolvedRows}
            empty="No resolved disputes."
            onOpen={(dispute, view) => setFocus({ id: dispute.id, view })}
          />
          <div className="dispute-add">
            <button
              type="button"
              className={`dispute-add-btn${addOpen ? " open" : ""}`}
              aria-expanded={addOpen}
              onClick={() => setAddOpen((open) => !open)}
            >
              <span className="dispute-add-plus" aria-hidden="true">{addOpen ? "×" : "+"}</span>
              {addOpen ? "Close" : "Add dispute"}
            </button>
            {addOpen ? (
              <form className="dispute-add-form" onSubmit={raise}>
                <label>
                  <span className="dispute-label">Session code <em>*</em></span>
                  <input value={sessionCode} onChange={(event) => setSessionCode(event.target.value)} placeholder="Session code" required />
                </label>
                <label>
                  <span className="dispute-label">Description <em>*</em></span>
                  <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is in dispute" required />
                </label>
                <label>
                  <span className="dispute-label">Assigned staff codes</span>
                  <input value={staffCodes} onChange={(event) => setStaffCodes(event.target.value)} placeholder="Optional, comma separated" />
                </label>
                <button type="submit" className="dispute-submit" disabled={raising}>{raising ? "Raising…" : "Raise dispute"}</button>
              </form>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function DisputeGroup({ title, rows, empty, onOpen }) {
  return (
    <section className="dispute-group">
      <h2 className="dispute-section-title">{title}</h2>
      {rows.length ? (
        <ul className="dispute-list">
          {rows.map((dispute) => (
            <li key={dispute.id} className="dispute-row">
              <div className="dispute-row-copy">
                <strong>{dispute.client_name || disputeTitle(dispute.created_at)}</strong>
                <span>
                  <SessionLink code={dispute.session_code} />
                  <span className="dispute-dot">·</span>
                  {formatDate(dispute.created_at)}
                </span>
              </div>
              <div className="dispute-row-actions">
                <span className={`dispute-pill ${dispute.resolved ? "done" : "open"}`}>
                  {dispute.resolved ? "Resolved" : "Open"}
                </span>
                <button type="button" className="dispute-icon primary" aria-label={`View threads for ${dispute.client_name || dispute.session_code}`} onClick={() => onOpen(dispute, "chat")}>
                  <IconComment />
                </button>
                <button type="button" className="dispute-icon" aria-label={`Manage ${dispute.client_name || dispute.session_code}`} onClick={() => onOpen(dispute, "manage")}>
                  <IconResolve />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="muted">{empty}</p>}
    </section>
  );
}

function DisputeCard({ dispute, mode, onMode, onBack, onChange, onError, onNotice }) {
  const [description, setDescription] = useState(dispute.description || "");
  const [resolution, setResolution] = useState(dispute.resolution?.text || "");
  const [resolutionImages, setResolutionImages] = useState([]);
  const [name, setName] = useState("");
  const [therapistCode, setTherapistCode] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(null);
  const [threadOpen, setThreadOpen] = useState(false);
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
      setThreadOpen(false);
    });
  }

  function saveThread(index) {
    const draft = drafts[index] ?? dispute.thread[index]?.text ?? "";
    run(`thread-${index}`, () => api(`/admin/disputes/${dispute.id}/thread/${index}`, {
      method: "PATCH",
      body: { code: getAdminCode(), thread: { text: draft } }
    }), "Thread updated.").then((ok) => {
      if (ok) setEditing(null);
    });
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
  const staff = (dispute.assigned_staff || []).map((person) => person.work_name || person.code).filter(Boolean).join(", ");

  return (
    <article className="dispute-sheet">
      <div className="dispute-sheet-bar">
        <button type="button" className="dispute-back" onClick={onBack}>
          <IconChevron /> Back to disputes
        </button>
        <div className="dispute-mode">
          <button type="button" className={mode === "chat" ? "active" : ""} onClick={() => onMode("chat")}>Threads</button>
          <button type="button" className={mode === "manage" ? "active" : ""} onClick={() => onMode("manage")}>Manage</button>
        </div>
      </div>

      <div className="dispute-summary">
        <div className="dispute-summary-icon" aria-hidden="true">
          <IconImage />
          {dispute.resolved ? null : <span className="dispute-alert">!</span>}
        </div>
        <div className="dispute-summary-copy">
          <div className="dispute-summary-title">
            <h2>{dispute.client_name || disputeTitle(dispute.created_at)}</h2>
            <span className={`dispute-pill ${dispute.resolved ? "done" : "open"}`}>
              {dispute.resolved ? "Resolved" : "Open"}
            </span>
          </div>
          <p className="dispute-description">{dispute.description || "No description"}</p>
          <p className="dispute-summary-note">
            Session <SessionLink code={dispute.session_code} />
            <span className="dispute-dot">·</span>
            {formatDate(dispute.created_at)}
            {staff ? <><span className="dispute-dot">·</span>Assigned {staff}</> : null}
          </p>
        </div>
      </div>

      {mode === "manage" ? (
        <>
          <section className="dispute-panel">
            <h3 className="dispute-panel-head"><IconDoc /> Edit description</h3>
            <form className="dispute-panel-body" onSubmit={saveDescription}>
              <label>
                <span className="dispute-label">Description <em>*</em></span>
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} required />
              </label>
              <div className="dispute-save-row">
                <button type="submit" className="dispute-outline" disabled={busy === "description"}>
                  <IconSave /> {busy === "description" ? "Saving…" : "Save description"}
                </button>
              </div>
            </form>
          </section>
          <section className="dispute-panel">
            <h3 className="dispute-panel-head"><IconResolve /> Resolve dispute</h3>
            <form className="dispute-panel-body" onSubmit={resolve}>
              {dispute.resolution?.text ? <p className="preserve">{dispute.resolution.text}</p> : <p className="muted">Not resolved yet.</p>}
              <ImageStrip urls={images} />
              <label>
                <span className="dispute-label">Resolution</span>
                <textarea value={resolution} onChange={(event) => setResolution(event.target.value)} placeholder="How this was settled" />
              </label>
              <label>
                <span className="dispute-label"><IconImage /> Resolution images</span>
                <FilePicker
                  multiple
                  fileName={resolutionImages.length ? resolutionImages.map((file) => file.name).join(", ") : ""}
                  onChange={(files) => setResolutionImages(Array.from(files || []))}
                />
              </label>
              <button type="submit" className="dispute-submit" disabled={busy === "resolve"}>
                <IconResolve /> {busy === "resolve" ? "Saving…" : "Resolve"}
              </button>
            </form>
          </section>
        </>
      ) : (
        <section className="dispute-panel">
          <div className="dispute-panel-head dispute-panel-head-split">
            <h3><IconComment /> Threads</h3>
            <p className="dispute-hint">
              <span className="dispute-hint-icon" aria-hidden="true">i</span>
              <span>Any therapist can reply here, including therapists who are not assigned to this session.</span>
            </p>
          </div>
          <div className="dispute-panel-body">
            {dispute.resolved ? (
              <div className="dispute-resolution-note">
                <strong>Resolution</strong>
                {dispute.resolution?.text ? <p className="preserve">{dispute.resolution.text}</p> : <p className="muted">No resolution text.</p>}
                <ImageStrip urls={images} />
              </div>
            ) : null}
            {thread.length ? (
              <ul className="dispute-messages">
                {thread.map((entry, index) => (
                  <li key={`${entry.datetime || "thread"}-${index}`} className="dispute-message">
                    <div className="dispute-message-meta">
                      <strong>{entry.name || "Staff"}</strong>
                      <span>{formatWhen(entry.datetime)}</span>
                    </div>
                    {editing === index ? (
                      <label>
                        <span className="dispute-label">Edit message</span>
                        <textarea
                          value={drafts[index] ?? entry.text}
                          onChange={(event) => setDrafts((current) => ({ ...current, [index]: event.target.value }))}
                        />
                      </label>
                    ) : <p>{entry.text}</p>}
                    {entry.image_url ? <ImageStrip urls={[entry.image_url]} /> : null}
                    <div className="dispute-message-actions">
                      {editing === index ? (
                        <>
                          <button type="button" className="dispute-outline" disabled={busy === `thread-${index}`} onClick={() => saveThread(index)}>Save</button>
                          <button type="button" className="dispute-outline" onClick={() => setEditing(null)}>Cancel</button>
                        </>
                      ) : (
                        <button type="button" className="dispute-outline" onClick={() => setEditing(index)}>Edit</button>
                      )}
                      <button type="button" className="dispute-outline danger" disabled={busy === `delete-${index}`} onClick={() => deleteThread(index)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="dispute-empty">
                <IconBubbles />
                <p><strong>No threads yet.</strong></p>
                <p>{dispute.resolved ? "No threads were added." : "Start a conversation by adding a thread below."}</p>
              </div>
            )}
            {dispute.resolved ? null : (
              <>
                <button
                  type="button"
                  className="dispute-add-toggle"
                  aria-expanded={threadOpen}
                  onClick={() => setThreadOpen((open) => !open)}
                >
                  {threadOpen ? "Close" : "Add thread"}
                </button>
                {threadOpen ? (
                  <form className="dispute-thread-grid" onSubmit={addThread}>
                    <label>
                      <span className="dispute-label">Name <em>*</em></span>
                      <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" required />
                    </label>
                    <label>
                      <span className="dispute-label">Therapist code <em>*</em></span>
                      <input value={therapistCode} onChange={(event) => setTherapistCode(event.target.value)} placeholder="Enter therapist's code" required />
                    </label>
                    <label className="span-all">
                      <span className="dispute-label">Message <em>*</em></span>
                      <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Type your message here..." required />
                    </label>
                    <label className="span-all">
                      <span className="dispute-label"><IconImage /> Attach image</span>
                      <FilePicker fileName={image?.name || ""} onChange={(files) => setImage(files?.[0] || null)} />
                    </label>
                    <button type="submit" className="dispute-submit" disabled={busy === "thread"}>
                      <IconSend /> {busy === "thread" ? "Adding…" : "Post thread"}
                    </button>
                  </form>
                ) : null}
              </>
            )}
          </div>
        </section>
      )}
    </article>
  );
}

function ImageStrip({ urls }) {
  if (!urls.length) return null;
  return (
    <div className="dispute-images">
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="" />
        </a>
      ))}
    </div>
  );
}

function FilePicker({ multiple = false, fileName, onChange }) {
  return (
    <span className="dispute-file">
      <input type="file" accept="image/*" multiple={multiple} onChange={(event) => onChange(event.target.files)} />
      <span className="dispute-file-btn">Choose file</span>
      <span className="dispute-file-name">{fileName || "No file chosen"}</span>
      <span className="dispute-file-hint">JPG or PNG</span>
    </span>
  );
}

function disputeTitle(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Dispute";
  return `Dispute ${formatDate(value)}`;
}

function formatWhen(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function IconResolve() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.2 12.2 10.8 14.8 15.8 9.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconComment() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 16.5 4.5 20l3.8-1.4A8 8 0 1 0 6 16.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 6 9 12l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconDoc() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="3.5" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconImage() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
      <path d="M7 16.5 10.2 13l2.2 2.2 1.6-1.6L17 16.5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function IconSave() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 4.5h9.2L19 8.3V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V6A1.5 1.5 0 0 1 6.5 4.5H6Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 4.5V9h7M8 19v-5h8v5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12 20 4l-6.2 16-2.3-6.3L4 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function IconBubbles() {
  return (
    <svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">
      <path d="M8 6.5h16a5 5 0 0 1 5 5v6.2a5 5 0 0 1-5 5H15l-5.2 4.2A1 1 0 0 1 8 25.8V6.5Z" fill="#ddd6fe" />
      <circle cx="13" cy="14" r="1.3" fill="#7c3aed" />
      <circle cx="16.6" cy="14" r="1.3" fill="#7c3aed" />
      <circle cx="20.2" cy="14" r="1.3" fill="#7c3aed" />
      <path d="M20 4h14a5 5 0 0 1 5 5v5.5a5 5 0 0 1-5 5h-6.2" stroke="#c4b5fd" strokeWidth="1.6" />
    </svg>
  );
}
