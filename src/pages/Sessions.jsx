import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { currentPeriod } from "../format";
import SessionCard from "../components/SessionCard";

const STATUSES = [
  ["pending", "Pending"],
  ["started", "Started"],
  ["ended", "Ended"],
  ["completed", "Completed"],
  ["disputed", "Disputed"]
];

const PAGE_SIZE = 10;

const MONTHS = [
  ["1", "January"],
  ["2", "February"],
  ["3", "March"],
  ["4", "April"],
  ["5", "May"],
  ["6", "June"],
  ["7", "July"],
  ["8", "August"],
  ["9", "September"],
  ["10", "October"],
  ["11", "November"],
  ["12", "December"]
];

export default function Sessions() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [sessionCode, setSessionCode] = useState("");
  const [status, setStatus] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState(() => currentPeriod().month);
  const [year, setYear] = useState(() => currentPeriod().year);
  const [sessions, setSessions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  async function load(nextPhone = phone) {
    setPage(1);
    const query = nextPhone.trim() ? `?phone=${encodeURIComponent(nextPhone.trim())}` : "";
    const [sessionRows, noteRows] = await Promise.all([
      api(`/admin/sessions${query}`),
      api("/admin/admin_notes").catch(() => [])
    ]);
    setSessions(sessionRows);
    setNotes(Array.isArray(noteRows) ? noteRows : []);
    return sessionRows;
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const request = code
      ? api(`/admin/sessions/${encodeURIComponent(code)}`).then((session) => [session]).catch(async () => {
        const rows = await api("/admin/sessions");
        const match = rows.find((row) => row.session_code === code);
        if (!match) throw new Error("Session not found.");
        return [match];
      })
      : load(phone);
    Promise.all([
      request,
      api("/admin/admin_notes").catch(() => [])
    ]).then(([sessionRows, noteRows]) => {
      if (cancelled) return;
      setSessions(sessionRows);
      setNotes(Array.isArray(noteRows) ? noteRows : []);
      setError("");
    }).catch((err) => {
      if (!cancelled) setError(err.message);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function refresh() {
    if (code) {
      const session = await api(`/admin/sessions/${encodeURIComponent(code)}`);
      setSessions([session]);
      setNotes(await api("/admin/admin_notes").catch(() => []));
      return;
    }
    await load(phone);
  }

  const listed = code ? sessions.filter((session) => session.session_code === code) : sessions;
  const codeQuery = sessionCode.trim().toLowerCase();
  const byCode = !code && codeQuery
    ? listed.filter((session) => String(session.session_code || "").toLowerCase().includes(codeQuery))
    : listed;
  const byStatus = !code && status ? byCode.filter((session) => session.status === status) : byCode;
  const periodReady = Boolean(month) && /^\d{4}$/.test(year);
  const periodError = dateMessage(day, month, year);
  const showAllDisputed = status === "disputed";
  const byMonth = !code && periodReady && !showAllDisputed ? byStatus.filter((session) => matchesDate(session, "", month, year)) : byStatus;
  const visible = !code && periodReady && day && !showAllDisputed ? byMonth.filter((session) => matchesDate(session, day, month, year)) : byMonth;
  const monthTotals = countBy(byStatus, (session) => {
    const parts = dateParts(session);
    return parts ? `${parts.year}-${pad(parts.month)}` : "";
  });
  const dayTotals = countBy(periodReady ? byMonth : byStatus, (session) => {
    const parts = dateParts(session);
    return parts ? `${parts.year}-${pad(parts.month)}-${pad(parts.day)}` : "";
  });
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageRows = code ? visible : visible.slice(pageStart, pageStart + PAGE_SIZE);

  return (
    <section>
      <header className="page-head">
        {code ? (
          <button type="button" className="ghost" onClick={() => navigate("/sessions")}>Back to sessions</button>
        ) : null}
        <h1>{code ? `Session ${code}` : "Sessions"}</h1>
        <p>Verify each payment, resolve comments, and tip the therapists on the session.</p>
      </header>
      {code ? null : (
        <form
          className="toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            load().catch((err) => setError(err.message));
          }}
        >
          <input
            placeholder="Client phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <input
            aria-label="Session code"
            placeholder="Session code"
            value={sessionCode}
            onChange={(event) => {
              setSessionCode(event.target.value);
              setPage(1);
            }}
          />
          <select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select aria-label="Day" value={day} onChange={(event) => { setDay(event.target.value); setPage(1); }}>
            <option value="">All days</option>
            {dayOptions(month, year).map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="Month"
            value={month}
            onChange={(event) => {
              const nextMonth = event.target.value;
              setMonth(nextMonth);
              if (day && Number(day) > daysInMonth(nextMonth, year)) setDay("");
              setPage(1);
            }}
          >
            <option value="">All months</option>
            {MONTHS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <input
            aria-label="Year"
            inputMode="numeric"
            placeholder="Year"
            value={year}
            onChange={(event) => {
              const nextYear = event.target.value;
              setYear(nextYear);
              if (day && Number(day) > daysInMonth(month, nextYear)) setDay("");
              setPage(1);
            }}
          />
          <button type="submit">Show client</button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setPhone("");
              setSessionCode("");
              setStatus("");
              setDay("");
              setMonth("");
              setYear("");
              setPage(1);
              load("").catch((err) => setError(err.message));
            }}
          >
            All sessions
          </button>
        </form>
      )}
      {code || loading ? null : (
        <>
          <div className="cards session-totals">
            <article>
              <span>Total sessions</span>
              <strong>{visible.length}</strong>
            </article>
            <article>
              <span>Total this month</span>
              <strong>{periodReady ? byMonth.length : "—"}</strong>
            </article>
            <article>
              <span>Total this day</span>
              <strong>{periodReady && day ? visible.length : "—"}</strong>
            </article>
          </div>
          <section className="panel">
            <h2>Total per month</h2>
            {monthTotals.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Year</th>
                      <th>Sessions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthTotals.map((row) => (
                      <tr key={row.key}>
                        <td data-label="Month">{monthName(row.month)}</td>
                        <td data-label="Year">{row.year}</td>
                        <td data-label="Sessions">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">No sessions.</p>}
          </section>
          <section className="panel">
            <h2>Total per day</h2>
            {dayTotals.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Sessions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dayTotals.map((row) => (
                      <tr key={row.key}>
                        <td data-label="Date">{row.label}</td>
                        <td data-label="Sessions">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">No sessions.</p>}
          </section>
        </>
      )}
      {error ? <p className="error">{error}</p> : null}
      {periodError ? <p className="error">{periodError}</p> : null}
      {loading && !visible.length ? <p className="muted">Loading sessions…</p> : null}
      {!loading && !visible.length ? <p className="muted">{emptyMessage(status, day, periodReady, codeQuery)}</p> : null}
      {code || pageCount <= 1 ? null : (
        <Pager page={currentPage} pageCount={pageCount} start={pageStart} count={pageRows.length} total={visible.length} onPage={setPage} />
      )}
      <div className="stack wide">
        {pageRows.map((session) => (
          <SessionCard
            key={session.session_code}
            session={session}
            notes={notes.filter((note) => note.session_code === session.session_code)}
            onChange={refresh}
            onDeleted={() => {
              if (code) navigate("/sessions");
              else return refresh();
            }}
            linked={!code}
            defaultOpen={Boolean(code)}
          />
        ))}
      </div>
      {code || pageCount <= 1 ? null : (
        <Pager page={currentPage} pageCount={pageCount} start={pageStart} count={pageRows.length} total={visible.length} onPage={setPage} />
      )}
    </section>
  );
}

function dateParts(session) {
  const match = String(session.session_date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function matchesDate(session, day, month, year) {
  const parts = dateParts(session);
  if (!parts) return false;
  if (Number(year) !== parts.year || Number(month) !== parts.month) return false;
  if (day && Number(day) !== parts.day) return false;
  return true;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function daysInMonth(month, year) {
  if (!month || !/^\d{4}$/.test(String(year))) return 31;
  return new Date(Number(year), Number(month), 0).getDate();
}

function dayOptions(month, year) {
  return Array.from({ length: daysInMonth(month, year) }, (_, index) => String(index + 1));
}

function dateMessage(day, month, year) {
  const yearReady = /^\d{4}$/.test(year);
  if (day && (!month || !yearReady)) return "Choose a month and year for that day.";
  if ((month && year && !yearReady) || (!month && yearReady)) return "Choose both a month and a year.";
  return "";
}

function monthName(month) {
  return MONTHS.find(([value]) => Number(value) === Number(month))?.[1] || month || "—";
}

function countBy(sessions, keyFor) {
  const counts = new Map();
  sessions.forEach((session) => {
    const key = keyFor(session);
    if (!key) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, count]) => {
    const [year, month, day] = key.split("-");
    const label = day
      ? `${monthName(month)} ${Number(day)}, ${year}`
      : `${monthName(month)} ${year}`;
    return { key, year, month, day, count, label };
  });
}

function emptyMessage(status, day, periodReady, sessionCode) {
  if (sessionCode) return "No session with that code.";
  if (periodReady && day) return "No sessions on that day.";
  if (periodReady) return "No sessions in that month.";
  if (status) return "No sessions with that status.";
  return "No sessions.";
}

function Pager({ page, pageCount, start, count, total, onPage }) {
  return (
    <div className="pager">
      <button type="button" className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Showing {start + 1}–{start + count} of {total}</span>
      <button type="button" className="ghost" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
