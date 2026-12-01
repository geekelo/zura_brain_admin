import { useEffect, useState } from "react";
import { api } from "../api";
import { currentPeriod, formatAmount, formatDate } from "../format";
import { ClientLink, SessionLink } from "../components/RecordLink";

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

export default function MainAccount() {
  const [detail, setDetail] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [totalBalance, setTotalBalance] = useState(null);
  const [month, setMonth] = useState(() => currentPeriod().month);
  const [year, setYear] = useState(() => currentPeriod().year);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    load(month, year).catch((err) => setError(err.message));
  }, []);

  async function load(nextMonth, nextYear) {
    const periodError = periodMessage(nextMonth, nextYear);
    if (periodError) {
      setError(periodError);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const query = nextMonth && nextYear ? `?month=${nextMonth}&year=${nextYear}` : "";
      const [account, allAccount, sessionRows] = await Promise.all([
        api(`/admin/main_accounts${query}`),
        nextMonth && nextYear ? api("/admin/main_accounts") : Promise.resolve(null),
        api("/admin/sessions")
      ]);
      setDetail(account);
      setTotalBalance(sumBalances((allAccount || account).summaries));
      setSessions(sessionRows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const expenses = detail?.expenses || [];
  const otherIncome = detail?.other_income || [];
  const summaries = detail?.summaries || [];
  const totals = detail?.totals || {};
  const monthSessions = sessions
    .filter((session) => matchesMonth(session, month, year))
    .sort((a, b) => String(b.session_date || "").localeCompare(String(a.session_date || "")));
  const sessionInflow = monthSessions.reduce((sum, session) => sum + Number(session.amount || 0), 0);

  function resetForm() {
    setDescription("");
    setAmount("");
  }

  function openAdd() {
    setEditing(null);
    resetForm();
    setAdding(true);
  }

  function openUpdate(expense) {
    setAdding(false);
    setEditing(expense);
    setDescription(expense.description || "");
    setAmount(expense.amount ?? "");
  }

  function closeForm() {
    setAdding(false);
    setEditing(null);
    resetForm();
  }

  async function saveExpense(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    const body = {
      main_account_expense: {
        description,
        amount: Number(amount)
      }
    };
    try {
      if (editing) {
        await api(`/admin/main_account_expenses/${editing.id}`, { method: "PATCH", body });
        setNotice("Expense updated.");
      } else {
        await api("/admin/main_account_expenses", { method: "POST", body });
        setNotice("Expense created.");
      }
      closeForm();
      await load(month, year);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteExpense(expense) {
    if (expense.id == null) return;
    const label = expense.description || "this expense";
    if (!window.confirm(`Delete ${label}?`)) return;
    setError("");
    setNotice("");
    try {
      await api(`/admin/main_account_expenses/${expense.id}`, { method: "DELETE" });
      if (editing?.id === expense.id) closeForm();
      setNotice("Expense deleted.");
      await load(month, year);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <header className="page-head">
        <h1>Main account</h1>
      </header>
      <form
        className="toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          load(month, year);
        }}
      >
        <select aria-label="Month" value={month} onChange={(event) => setMonth(event.target.value)}>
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
          onChange={(event) => setYear(event.target.value)}
        />
        <button type="submit">Show month</button>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            setMonth("");
            setYear("");
            load("", "");
          }}
        >
          All records
        </button>
      </form>
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="notice">{notice}</p> : null}
      {loading && !detail ? <p className="muted">Loading main account…</p> : null}
      {detail ? (
        <>
          <div className="cards">
            <article>
              <span>Total balance</span>
              <strong>{formatAmount(totalBalance)}</strong>
            </article>
            <article>
              <span>Session inflow</span>
              <strong>{formatAmount(sessionInflow)}</strong>
            </article>
            <article>
              <span>Other income</span>
              <strong>{formatAmount(totals.other_income)}</strong>
            </article>
            <article>
              <span>Expenses</span>
              <strong>{formatAmount(totals.expenses)}</strong>
            </article>
          </div>
          {adding || editing ? (
            <form className="panel" onSubmit={saveExpense}>
              <div className="section-head">
                <h2>{editing ? "Update expense" : "Add expense"}</h2>
                <button type="button" className="ghost" onClick={closeForm}>Close</button>
              </div>
              <label>
                Description
                <input value={description} onChange={(event) => setDescription(event.target.value)} required />
              </label>
              <label>
                Amount
                <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
              </label>
              <div className="form-actions">
                <button type="submit">{editing ? "Update" : "Create"}</button>
                <button type="button" className="ghost" onClick={closeForm}>Close</button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={openAdd}>Add</button>
          )}
          <section className="panel">
            <h2>Sessions</h2>
            <p className="muted">{month && year ? "Sessions in the selected month. Their amounts are the session inflow." : "All sessions. Choose a month to limit this list."}</p>
            {monthSessions.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Session</th>
                      <th>Client</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthSessions.map((session) => (
                      <tr key={session.session_code}>
                        <td data-label="Date">{formatDate(session.session_date)}</td>
                        <td data-label="Amount">{formatAmount(session.amount)}</td>
                        <td data-label="Session"><SessionLink code={session.session_code} /></td>
                        <td data-label="Client"><ClientLink name={session.client?.name} phone={session.client?.phone} /></td>
                        <td data-label="Status"><span className={`pill ${session.status}`}>{session.status || "—"}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">{month && year ? "No sessions for this month." : "No sessions."}</p>}
          </section>
          <section className="panel">
            <h2>Other income</h2>
            <p className="muted">Settled client support payins posted to the main account.</p>
            {otherIncome.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Description</th>
                      <th>Client</th>
                      <th>Session</th>
                    </tr>
                  </thead>
                  <tbody>
                    {otherIncome.map((row) => (
                      <tr key={row.id || `${row.created_at}-${row.description}`}>
                        <td data-label="Date">{formatDate(row.created_at)}</td>
                        <td data-label="Amount">{formatAmount(row.amount)}</td>
                        <td data-label="Description">{row.description || "—"}</td>
                        <td data-label="Client">{row.client_name || "—"}</td>
                        <td data-label="Session">{row.session_code || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">No other income.</p>}
          </section>
          <section className="panel">
            <h2>Expenses</h2>
            {expenses.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Description</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((expense, index) => (
                      <tr key={expense.id || `${expense.created_at}-${expense.amount}-${index}`}>
                        <td data-label="Date">{formatDate(expense.created_at)}</td>
                        <td data-label="Amount">{formatAmount(expense.amount)}</td>
                        <td data-label="Description">{expense.description || "—"}</td>
                        <td className="actions" data-label="Actions">
                          {expense.id == null ? null : (
                            <>
                              <button type="button" className="ghost" onClick={() => openUpdate(expense)}>Update</button>
                              <button type="button" className="ghost" onClick={() => deleteExpense(expense)}>Delete</button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">No expenses.</p>}
          </section>
          <section className="panel">
            <h2>Monthly summaries</h2>
            <p className="muted">Balance is session inflow + lunez inflow + other income − expenses.</p>
            {summaries.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Year</th>
                      <th>Session inflow</th>
                      <th>Lunez inflow</th>
                      <th>Other income</th>
                      <th>Expenses</th>
                      <th>Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaries.map((summary) => (
                      <tr key={`${summary.year}-${summary.month}`}>
                        <td data-label="Month">{monthName(summary.month)}</td>
                        <td data-label="Year">{summary.year}</td>
                        <td data-label="Session inflow">{formatAmount(summary.total_session_inflow)}</td>
                        <td data-label="Lunez inflow">{formatAmount(summary.total_lunez_inflow)}</td>
                        <td data-label="Other income">{formatAmount(summary.total_other_income)}</td>
                        <td data-label="Expenses">{formatAmount(summary.total_main_account_outflow)}</td>
                        <td data-label="Balance">{formatAmount(summary.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">No saved monthly summary.</p>}
          </section>
        </>
      ) : null}
    </section>
  );
}

function periodMessage(month, year) {
  if (!month && !year) return "";
  if (!month || !year) return "Choose both a month and a year.";
  if (!/^\d{4}$/.test(year)) return "Enter a four-digit year.";
  return "";
}

function monthName(month) {
  return MONTHS.find(([value]) => Number(value) === Number(month))?.[1] || month || "—";
}

function sumBalances(summaries) {
  return (summaries || []).reduce((sum, row) => sum + Number(row.balance || 0), 0);
}

function matchesMonth(session, month, year) {
  if (!month || !year) return true;
  const match = String(session.session_date || "").match(/^(\d{4})-(\d{2})/);
  if (!match) return false;
  return Number(match[1]) === Number(year) && Number(match[2]) === Number(month);
}
