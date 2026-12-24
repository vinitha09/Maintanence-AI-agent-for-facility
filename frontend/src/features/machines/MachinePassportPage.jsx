import { useEffect, useMemo, useState } from "react";
import { apiFetch, responseError } from "../../shared/api";
import "./MachinePassportPage.css";

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function readable(value) {
  return String(value || "Record")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function MachinePassportPage({
  machine,
  facilityName,
  systemName,
  locationName,
  canUseAi,
  onBack,
  onAddLog,
  onOpenManuals,
  onAskMachine,
}) {
  const [logs, setLogs] = useState([]);
  const [manuals, setManuals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState(
    `What is the maintenance history of ${machine.machine_code}, and what should I check first if it fails?`
  );

  useEffect(() => {
    let active = true;

    async function loadPassport() {
      setLoading(true);
      setError("");
      try {
        const [logsResponse, manualsResponse] = await Promise.all([
          apiFetch(`/maintenance-logs?machine_id=${machine.id}`),
          apiFetch(`/machines/${machine.id}/manuals`),
        ]);
        if (!logsResponse.ok) {
          throw await responseError(
            logsResponse,
            "Could not load this machine's maintenance history."
          );
        }
        if (!manualsResponse.ok) {
          throw await responseError(
            manualsResponse,
            "Could not load this machine's manuals."
          );
        }
        const [logData, manualData] = await Promise.all([
          logsResponse.json(),
          manualsResponse.json(),
        ]);
        if (!active) return;
        setLogs(Array.isArray(logData) ? logData : []);
        setManuals(Array.isArray(manualData) ? manualData : []);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.message || "Could not load the machine details."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPassport();
    return () => {
      active = false;
    };
  }, [machine.id]);

  const summary = useMemo(() => {
    const breakdowns = logs.filter((log) =>
      ["problem", "breakdown"].includes(String(log.record_type).toLowerCase())
    ).length;
    const open = logs.filter(
      (log) =>
        log.record_type === "problem" &&
        ["OPEN", "IN_PROGRESS"].includes(String(log.status).toUpperCase())
    ).length;
    return {
      breakdowns,
      open,
      lastRecord: logs[0]?.recorded_on,
    };
  }, [logs]);

  async function openManual(manual) {
    const newWindow = window.open("", "_blank");
    if (!newWindow) {
      setError("Allow pop-ups to open this manual.");
      return;
    }
    try {
      const response = await apiFetch(manual.file_url);
      if (!response.ok) {
        throw await responseError(response, "Could not open this manual.");
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      newWindow.location.href = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch (requestError) {
      newWindow.close();
      setError(requestError.message || "Could not open this manual.");
    }
  }

  function submitQuestion(event) {
    event.preventDefault();
    if (question.trim()) onAskMachine(question.trim());
  }

  return (
    <section className="page-content machine-passport-page">
      <button type="button" className="page-back-button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to Machines
      </button>

      <div className="passport-hero content-card">
        <div>
          <p className="eyebrow">MACHINE DETAILS</p>
          <h1>{machine.machine_name}</h1>
          <p className="passport-code">{machine.machine_code}</p>
          <p className="page-description">
            {machine.description ||
              "Identity, manuals, and complete maintenance history for this machine."}
          </p>
          <div className="passport-actions">
            <button type="button" className="primary-button" onClick={onAddLog}>
              Add record
            </button>
            <button type="button" onClick={onOpenManuals}>Manuals</button>
          </div>
        </div>
        <span className={`passport-status status-${String(machine.status).toLowerCase()}`}>
          {readable(machine.status)}
        </span>
      </div>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <section className="passport-stats" aria-label="Machine summary">
        <article className="content-card">
          <span>History records</span>
          <strong>{loading ? "…" : logs.length}</strong>
          <small>Digitized maintenance entries</small>
        </article>
        <article className="content-card">
          <span>Problems reported</span>
          <strong>{loading ? "…" : summary.breakdowns}</strong>
          <small>Faults reported for this machine</small>
        </article>
        <article className="content-card">
          <span>Open problems</span>
          <strong>{loading ? "…" : summary.open}</strong>
          <small>Waiting for a repair solution</small>
        </article>
        <article className="content-card">
          <span>Last record</span>
          <strong className="passport-date">
            {loading ? "…" : formatDate(summary.lastRecord)}
          </strong>
          <small>Most recent maintenance entry</small>
        </article>
      </section>

      <div className="passport-grid">
        <div className="passport-main-column">
          <section className="content-card passport-section">
            <div className="passport-section-heading">
              <div>

                <h2>Maintenance timeline</h2>
              </div>
              <span>{logs.length} records</span>
            </div>

            {loading ? (
              <p className="passport-empty">Loading maintenance history…</p>
            ) : logs.length === 0 ? (
              <p className="passport-empty">
                No maintenance history has been recorded for this machine yet.
                Add daily updates, problems, and repair solutions so the AI can learn from
                them.
              </p>
            ) : (
              <ol className="passport-timeline">
                {logs.map((log) => (
                  <li key={log.id} className="passport-timeline-item">
                    <div className="passport-timeline-marker" aria-hidden="true" />
                    <article>
                      <div className="passport-log-heading">
                        <div>
                          <time dateTime={log.recorded_on}>
                            {formatDate(log.recorded_on)}
                          </time>
                          <h3>
                            {{ daily: "Daily update", problem: "Problem", repair: "Repair solution" }[log.record_type] ?? readable(log.record_type)}
                            {log.record_number ? ` #${log.record_number}` : ""}
                          </h3>
                        </div>
                        <span className="passport-chip">
                          {log.record_type === "problem"
                            ? log.status === "CLOSED"
                              ? "Problem closed"
                              : "Open problem"
                            : log.record_type === "repair"
                              ? "Problem solved"
                              : "Daily update"}
                        </span>
                      </div>
                      {log.record_type === "problem" && log.symptoms && (
                        <p><strong>Symptoms:</strong> {log.symptoms}</p>
                      )}
                      <p>
                        {log.record_type === "problem" && <strong>What is wrong: </strong>}
                        {log.record_type === "repair" && <strong>Fault / root cause: </strong>}
                        {log.description}
                      </p>
                      {log.record_type === "repair" && (
                        <p className="linked-record">
                          {log.related_problem_id
                            ? `This repair solution${log.record_number ? ` #${log.record_number}` : ""} closed the reported problem.`
                            : "Preventive maintenance work — no reported problem linked."}
                        </p>
                      )}
                      {log.record_type === "repair" &&
                        (log.repair_actions || log.outcome) && (
                          <details className="log-more">
                            <summary>Work done and result</summary>
                            {log.repair_actions && (
                              <p><strong>Work done:</strong> {log.repair_actions}</p>
                            )}
                            {log.outcome && (
                              <p><strong>Result:</strong> {log.outcome}</p>
                            )}
                          </details>
                        )}
                    </article>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="passport-side-column">
          <section className="content-card passport-section">

            <h2>Machine details</h2>
            <dl className="passport-details">
              <div>
                <dt>Machine code</dt>
                <dd>{machine.machine_code}</dd>
              </div>
              <div>
                <dt>Facility</dt>
                <dd>{facilityName || "Not assigned"}</dd>
              </div>
              <div>
                <dt>Functional system</dt>
                <dd>{systemName || "Not assigned"}</dd>
              </div>
              <div>
                <dt>Physical location</dt>
                <dd>{locationName || "Not assigned"}</dd>
              </div>
              <div>
                <dt>Registered</dt>
                <dd>{formatDate(machine.created_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="content-card passport-section">
            <div className="passport-section-heading">
              <div>

                <h2>Manuals</h2>
              </div>
              <span>{manuals.length}</span>
            </div>
            {loading ? (
              <p className="passport-empty">Loading manuals…</p>
            ) : manuals.length === 0 ? (
              <p className="passport-empty">
                No manual files are linked yet. Upload a PDF from the Manuals
                page so Ask AI can cite it.
              </p>
            ) : (
              <ul className="passport-manuals">
                {manuals.map((manual) => {
                  const isDemoManual = String(manual.document_id).startsWith(
                    "demo-"
                  );
                  return (
                    <li key={manual.id}>
                      <div>
                        <strong>{manual.filename}</strong>
                        <small>
                          {isDemoManual
                            ? "Sample manual · generated PDF"
                            : `Uploaded ${formatDate(manual.uploaded_at)}`}
                        </small>
                      </div>
                      {manual.file_url && (
                        <button type="button" onClick={() => openManual(manual)}>
                          Open PDF
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="content-card passport-section passport-ask">

            <h2>Ask about {machine.machine_code}</h2>
            <p>
              The answer is searched only in this machine&apos;s history and
              manuals, with sources shown.
            </p>
            {canUseAi ? (
              <form onSubmit={submitQuestion}>
                <label htmlFor="passport-question">Your question</label>
                <textarea
                  id="passport-question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  rows={4}
                  required
                />
                <button type="submit" disabled={!question.trim()}>
                  Ask AI about this machine
                </button>
              </form>
            ) : (
              <p className="passport-empty">
                AI assistance becomes available after administrator approval.
              </p>
            )}
          </section>
        </aside>
      </div>
    </section>
  );
}
