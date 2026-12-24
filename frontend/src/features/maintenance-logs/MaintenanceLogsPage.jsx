import { useEffect, useMemo, useState } from "react";
import "./MaintenanceLogs.css";
import { apiFetch, responseError } from "../../shared/api";

const TODAY = new Date().toISOString().slice(0, 10);
const TYPES = [
  { id: "all", label: "All records" },
  { id: "daily", label: "Daily updates" },
  { id: "problem", label: "Problems" },
  { id: "repair", label: "Repair solutions" },
];

function typeLabel(type) {
  return { daily: "Daily update", problem: "Problem", repair: "Repair solution" }[type] ?? type;
}

function recordLabel(log) {
  return log?.record_number
    ? `${typeLabel(log.record_type)} #${log.record_number}`
    : typeLabel(log?.record_type);
}

export default function MaintenanceLogsPage({
  machines = [],
  facilities = [],
  systems = [],
  locations = [],
  machinesLoading = false,
  isAdmin = false,
  initialMachineId = "",
  openFormRequest = 0,
  initialRepairProblem = null,
  initialProblemDraft = null,
  onAskProblem,
  onLogsChanged,
}) {
  const [activeType, setActiveType] = useState("all");
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState("");
  const [saving, setSaving] = useState(false);
  const [closingProblemId, setClosingProblemId] = useState(null);
  const [lastReportedProblem, setLastReportedProblem] = useState(null);
  const [editingLog, setEditingLog] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [showForm, setShowForm] = useState(openFormRequest > 0 || Boolean(initialRepairProblem) || Boolean(initialProblemDraft));
  const [search, setSearch] = useState("");
  const [machineFilter, setMachineFilter] = useState(initialMachineId);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    recordType: initialRepairProblem
      ? "repair"
      : initialProblemDraft
        ? "problem"
        : "daily",
    machineId: initialRepairProblem
      ? String(initialRepairProblem.machine_id)
      : initialProblemDraft?.machineId
        ? String(initialProblemDraft.machineId)
        : initialMachineId,
    date: TODAY,
    symptoms: initialProblemDraft?.symptoms ?? "",
    description:
      initialRepairProblem?.description ?? initialProblemDraft?.description ?? "",
    aiSuggestion: initialProblemDraft?.aiSuggestion ?? "",
    repairActions: "",
    outcome: "",
    relatedProblemId: initialRepairProblem ? String(initialRepairProblem.id) : "",
  });

  useEffect(() => {
    let active = true;
    async function fetchLogs() {
      try {
        const response = await apiFetch("/maintenance-logs");
        if (!response.ok) {
          throw await responseError(response, "Could not load maintenance logs.");
        }
        const data = await response.json();
        if (active) setLogs(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setLogsError(err.message || "Could not connect to the backend.");
      } finally {
        if (active) setLogsLoading(false);
      }
    }
    fetchLogs();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    onLogsChanged?.(logs);
  }, [logs, onLogsChanged]);

  const machineName = (id) =>
    machines.find((machine) => String(machine.id) === String(id))?.machine_name ??
    "Unknown machine";
  const machineCode = (id) =>
    machines.find((machine) => String(machine.id) === String(id))?.machine_code;

  const counts = useMemo(() => ({
    all: logs.length,
    daily: logs.filter((log) => log.record_type === "daily").length,
    problem: logs.filter((log) => log.record_type === "problem").length,
    repair: logs.filter((log) => log.record_type === "repair").length,
  }), [logs]);

  const logById = useMemo(
    () => new Map(logs.map((log) => [log.id, log])),
    [logs]
  );
  const repairByProblemId = useMemo(() => {
    const repairs = new Map();
    logs.forEach((log) => {
      if (log.record_type === "repair" && log.related_problem_id) {
        repairs.set(log.related_problem_id, log);
      }
    });
    return repairs;
  }, [logs]);
  const openProblemsForSelectedMachine = useMemo(
    () =>
      logs.filter(
        (log) =>
          log.record_type === "problem" &&
          log.status !== "CLOSED" &&
          String(log.machine_id) === String(form.machineId)
      ),
    [logs, form.machineId]
  );

  const visibleLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (activeType !== "all" && log.record_type !== activeType) return false;
      if (machineFilter && String(log.machine_id) !== machineFilter) return false;
      if (statusFilter && log.status !== statusFilter) return false;
      if (!query) return true;
      const machine = machines.find((item) => item.id === log.machine_id);
      return [recordLabel(log), log.record_number ? `#${log.record_number}` : "", machine?.machine_name, machine?.machine_code, log.description, log.symptoms, log.ai_suggestion, log.repair_actions, log.outcome]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [logs, activeType, machineFilter, statusFilter, search, machines]);

  function updateForm(field, value) {
    setForm((previous) => {
      const next = { ...previous, [field]: value };
      if (field === "machineId" || field === "recordType") {
        next.relatedProblemId = "";
      }
      if (field === "relatedProblemId" && value) {
        const problem = logById.get(Number(value));
        if (problem && !previous.description.trim()) {
          next.description = problem.description;
        }
      }
      return next;
    });
  }

  function startRepair(problem) {
    setForm((previous) => ({
      ...previous,
      recordType: "repair",
      machineId: String(problem.machine_id),
      date: TODAY,
      symptoms: "",
      description: problem.description,
      repairActions: "",
      outcome: "",
      relatedProblemId: String(problem.id),
    }));
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setLogsError("");
    const payload = {
      machine_id: Number(form.machineId),
      record_type: form.recordType,
      recorded_on: form.date,
      description: form.description.trim(),
      symptoms: form.recordType === "problem" ? form.symptoms.trim() : null,
      ai_suggestion:
        form.recordType === "problem" && form.aiSuggestion.trim()
          ? form.aiSuggestion.trim().slice(0, 8000)
          : null,
      repair_actions: form.recordType === "repair" ? form.repairActions.trim() : null,
      outcome: form.recordType === "repair" ? form.outcome.trim() : null,
      related_problem_id:
        form.recordType === "repair" && form.relatedProblemId
          ? Number(form.relatedProblemId)
          : null,
    };
    try {
      const response = await apiFetch("/maintenance-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw await responseError(response, "Could not save this maintenance record.");
      }
      const data = await response.json();
      setLogs((previous) => [
        data,
        ...previous.map((log) =>
          data.related_problem_id && log.id === data.related_problem_id
            ? { ...log, status: "CLOSED" }
            : log
        ),
      ]);
      setLastReportedProblem(data.record_type === "problem" ? data : null);
      setActiveType(form.recordType);
      setMachineFilter(String(form.machineId));
      setForm((previous) => ({
        ...previous,
        date: TODAY,
        symptoms: "",
        description: "",
        aiSuggestion: "",
        repairActions: "",
        outcome: "",
        relatedProblemId: "",
      }));
      setShowForm(false);
    } catch (err) {
      setLogsError(err.message || "Could not connect to the backend.");
    } finally {
      setSaving(false);
    }
  }

  async function closeProblem(logId) {
    if (
      !window.confirm(
        "Close this problem without recording a repair solution? Use this only for a false alarm, duplicate, or work recorded elsewhere."
      )
    ) {
      return;
    }
    setClosingProblemId(logId);
    setLogsError("");
    try {
      const response = await apiFetch(`/maintenance-logs/${logId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CLOSED" }),
      });
      if (!response.ok) throw await responseError(response, "Could not close this problem.");
      const data = await response.json();
      setLogs((previous) => previous.map((log) => (log.id === logId ? data : log)));
    } catch (err) {
      setLogsError(err.message || "Could not connect to the backend.");
    } finally {
      setClosingProblemId(null);
    }
  }

  async function saveLogEdit(event) {
    event.preventDefault();
    if (!editingLog) return;
    setSavingEdit(true);
    setLogsError("");
    try {
      const response = await apiFetch(`/maintenance-logs/${editingLog.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: editingLog.description,
          symptoms: editingLog.symptoms || null,
          repair_actions: editingLog.repair_actions || null,
          outcome: editingLog.outcome || null,
        }),
      });
      if (!response.ok) throw await responseError(response, "Could not update this record.");
      const data = await response.json();
      setLogs((previous) => previous.map((log) => (log.id === data.id ? data : log)));
      setEditingLog(null);
    } catch (err) {
      setLogsError(err.message || "Could not connect to the backend.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteLog(log) {
    if (!window.confirm("Archive this maintenance record? It will be removed from AI search.")) return;
    setLogsError("");
    try {
      const response = await apiFetch(`/maintenance-logs/${log.id}`, { method: "DELETE" });
      if (!response.ok) throw await responseError(response, "Could not delete this record.");
      setLogs((previous) => previous.filter((item) => item.id !== log.id));
      if (editingLog?.id === log.id) setEditingLog(null);
    } catch (err) {
      setLogsError(err.message || "Could not connect to the backend.");
    }
  }

  const machineOptionLabel = (machine) => {
    const facility = facilities.find((item) => item.id === machine.facility_id)?.name;
    const system = systems.find((item) => item.id === machine.functional_system_id)?.name;
    const location = locations.find((item) => item.id === machine.physical_location_id)?.name;
    return [machine.machine_name, machine.machine_code, facility, system, location]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <h1>Maintenance Logs</h1>
          <p className="page-description">
            Daily update = routine observation. Problem = fault waiting for action. Repair solution = completed work that closes its problem.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => setShowForm((value) => !value)}
          >
            {showForm ? "Close form" : "Add record"}
          </button>
        </div>
      </div>

      {logsError && <p className="error-message" role="alert">{logsError}</p>}

      {showForm && (
        <form className="content-card log-form-card" onSubmit={saveRecord}>
          <div className="panel-heading">
            <div>
              <h2>Add maintenance record</h2>
              <p>First report the problem, then ask AI for a solution. After doing the work, record the repair solution here to close that problem.</p>
            </div>
          </div>
          <div className="log-form-grid">
            <label>
              Record type
              <select
                value={form.recordType}
                onChange={(event) => updateForm("recordType", event.target.value)}
              >
                <option value="daily">Daily update</option>
                <option value="problem">Report problem</option>
                <option value="repair">Record repair solution</option>
              </select>
              <small className="field-help">
                {form.recordType === "daily"
                  ? "Daily update. No fault needs action."
                  : form.recordType === "problem"
                    ? "Fault found. Ask AI for a solution, then record the repair solution to close it."
                    : "Work is finished. Link the reported problem so saving closes it automatically."}
              </small>
            </label>
            <label>
              Date
              <input
                type="date"
                value={form.date}
                onChange={(event) => updateForm("date", event.target.value)}
                required
              />
            </label>
            <label className="full-width">
              Machine
              <select
                value={form.machineId}
                onChange={(event) => updateForm("machineId", event.target.value)}
                disabled={machinesLoading}
                required
              >
                <option value="">{machinesLoading ? "Loading machines…" : "Select a machine"}</option>
                {machines.map((machine) => (
                  <option key={machine.id} value={String(machine.id)}>
                    {machineOptionLabel(machine)}
                  </option>
                ))}
              </select>
            </label>

            {form.recordType === "repair" && (
              <label className="full-width">
                Which reported problem does this repair solution close?
                <select
                  value={form.relatedProblemId}
                  onChange={(event) => updateForm("relatedProblemId", event.target.value)}
                  disabled={!form.machineId}
                >
                  <option value="">
                    {form.machineId
                      ? "No reported problem — preventive maintenance work"
                      : "Select a machine first"}
                  </option>
                  {openProblemsForSelectedMachine.map((problem) => (
                    <option key={problem.id} value={String(problem.id)}>
                      {recordLabel(problem)} · {problem.recorded_on} · {problem.symptoms || problem.description}
                    </option>
                  ))}
                </select>
                <small className="field-help">
                  {form.relatedProblemId
                    ? "Saving this repair solution will close the selected problem."
                    : openProblemsForSelectedMachine.length > 0
                      ? "Choose one if this work fixes a reported problem."
                      : "No open problem for this machine. This will be saved as preventive maintenance work."}
                </small>
              </label>
            )}

            {form.recordType === "problem" && (
              <label className="full-width">
                Symptoms
                <input
                  value={form.symptoms}
                  onChange={(event) => updateForm("symptoms", event.target.value)}
                  placeholder="e.g. Unusual vibration and rising temperature"
                  required
                />
              </label>
            )}

            {form.recordType === "problem" && form.aiSuggestion && (
              <div className="full-width linked-record">
                <strong>AI suggested solution saved with this problem.</strong>
                <p>
                  This is advice only. The problem closes only when the actual
                  repair solution is recorded after the work.
                </p>
                <details>
                  <summary>View AI suggestion</summary>
                  <p>{form.aiSuggestion}</p>
                </details>
              </div>
            )}

            <label className="full-width">
              {form.recordType === "daily"
                ? "Observations"
                : form.recordType === "problem"
                  ? "What is wrong?"
                  : "Fault found / root cause"}
              <textarea
                value={form.description}
                onChange={(event) => updateForm("description", event.target.value)}
                placeholder={
                  form.recordType === "daily"
                    ? "Inspections, machine condition, unusual noise, temperature, or other observations…"
                    : form.recordType === "problem"
                      ? "What happened, when it started, and what was observed…"
                      : "What caused the fault? Example: cooler fins blocked with dust…"
                }
                rows={4}
                required
              />
            </label>

            {form.recordType === "repair" && (
              <>
                <label className="full-width">
                  Solution steps / work done
                  <textarea
                    value={form.repairActions}
                    onChange={(event) => updateForm("repairActions", event.target.value)}
                    placeholder="Diagnosis, repair steps, and parts replaced…"
                    rows={4}
                    required
                  />
                </label>
                <label className="full-width">
                  Outcome
                  <textarea
                    value={form.outcome}
                    onChange={(event) => updateForm("outcome", event.target.value)}
                    placeholder="Did the machine return to normal operation? What was tested?"
                    rows={3}
                    required
                  />
                </label>
              </>
            )}
          </div>
          <div className="form-actions">
            <button type="submit" className="primary-button" disabled={saving}>
              {saving
                ? "Saving…"
                : form.recordType === "problem"
                  ? "Report open problem"
                  : form.recordType === "repair" && form.relatedProblemId
                    ? "Save repair solution and close problem"
                    : form.recordType === "repair"
                      ? "Save repair solution"
                      : "Save daily update"}
            </button>
            <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {lastReportedProblem && (
        <section className="problem-solution-banner" aria-label="Problem reported">
          <div>
            <h2>{recordLabel(lastReportedProblem)} reported for {machineName(lastReportedProblem.machine_id)}</h2>
            <p>
              Next step: ask AI for a solution using this machine&apos;s history
              and manuals. After the work, record the repair solution to close it.
            </p>
          </div>
          <div className="maintenance-record-actions">
            {onAskProblem && (
              <button
                type="button"
                className="primary-button"
                onClick={() => onAskProblem(lastReportedProblem)}
              >
                Ask AI for solution
              </button>
            )}
            <button type="button" onClick={() => startRepair(lastReportedProblem)}>
              Record repair solution
            </button>
          </div>
        </section>
      )}

      <div className="logs-tabs" role="tablist" aria-label="Maintenance record types">
        {TYPES.map((type) => (
          <button
            key={type.id}
            type="button"
            role="tab"
            aria-selected={activeType === type.id}
            className={`logs-tab ${activeType === type.id ? "active" : ""}`}
            onClick={() => setActiveType(type.id)}
          >
            {type.label}<span className="count">{counts[type.id]}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <label className="field field-grow">
          Search records
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search machine, symptom, solution, result…"
          />
        </label>
        <label className="field">
          Machine
          <select value={machineFilter} onChange={(event) => setMachineFilter(event.target.value)}>
            <option value="">All machines</option>
            {machines.map((machine) => (
              <option key={machine.id} value={String(machine.id)}>
                {machine.machine_name} · {machine.machine_code}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Problem status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All records</option>
            <option value="OPEN">Open problems</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="CLOSED">Closed / completed</option>
          </select>
        </label>
      </div>

      <section className="content-card maintenance-records" aria-label="Maintenance records">
        {logsLoading ? (
          <p className="maintenance-empty">Loading maintenance records…</p>
        ) : visibleLogs.length === 0 ? (
          <p className="maintenance-empty">
            No records match this view. Add a record or clear the filters.
          </p>
        ) : (
          visibleLogs.map((log) => (
            <article className="maintenance-record" key={log.id}>
              {editingLog?.id === log.id ? (
                <form className="maintenance-edit-form" onSubmit={saveLogEdit}>
                  <strong>{recordLabel(log)} · {machineName(log.machine_id)} · {log.recorded_on}</strong>
                  {log.record_type === "problem" && (
                    <label>
                      Symptoms
                      <textarea
                        required
                        value={editingLog.symptoms ?? ""}
                        onChange={(event) => setEditingLog((current) => ({ ...current, symptoms: event.target.value }))}
                      />
                    </label>
                  )}
                  <label>
                    Description
                    <textarea
                      required
                      value={editingLog.description ?? ""}
                      onChange={(event) => setEditingLog((current) => ({ ...current, description: event.target.value }))}
                    />
                  </label>
                  {log.record_type === "repair" && (
                    <>
                      <label>
                        Solution steps / work done
                        <textarea
                          required
                          value={editingLog.repair_actions ?? ""}
                          onChange={(event) => setEditingLog((current) => ({ ...current, repair_actions: event.target.value }))}
                        />
                      </label>
                      <label>
                        Outcome
                        <textarea
                          required
                          value={editingLog.outcome ?? ""}
                          onChange={(event) => setEditingLog((current) => ({ ...current, outcome: event.target.value }))}
                        />
                      </label>
                    </>
                  )}
                  <div className="maintenance-record-actions">
                    <button type="submit" className="primary-button" disabled={savingEdit}>
                      {savingEdit ? "Saving…" : "Save changes"}
                    </button>
                    <button type="button" onClick={() => setEditingLog(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <p className="record-meta">
                      {recordLabel(log)} · {log.recorded_on}
                      {machineCode(log.machine_id) ? ` · ${machineCode(log.machine_id)}` : ""}
                    </p>
                    <strong>{machineName(log.machine_id)}</strong>

                    {log.record_type === "daily" && <p>{log.description}</p>}

                    {log.record_type === "problem" && (
                      <>
                        {log.symptoms && <p><strong>Symptoms:</strong> {log.symptoms}</p>}
                        <p><strong>What is wrong:</strong> {log.description}</p>
                        {repairByProblemId.get(log.id) ? (
                          <p className="linked-record">
                            <strong>Solved by {recordLabel(repairByProblemId.get(log.id))} on {repairByProblemId.get(log.id).recorded_on}:</strong>{" "}
                            {repairByProblemId.get(log.id).outcome}
                          </p>
                        ) : log.status === "CLOSED" ? (
                          <p className="linked-record">Closed without a linked repair solution.</p>
                        ) : (
                          <p className="linked-record">Next step: Ask AI for a solution. After the work, record the repair solution to close this problem.</p>
                        )}
                        {log.ai_suggestion && (
                          <details className="log-more">
                            <summary>AI suggested solution (advice only)</summary>
                            <p>{log.ai_suggestion}</p>
                          </details>
                        )}
                      </>
                    )}

                    {log.record_type === "repair" && (
                      <>
                        {log.related_problem_id && logById.get(log.related_problem_id) ? (
                          <p className="linked-record">
                            <strong>Fixes {recordLabel(logById.get(log.related_problem_id))} reported {logById.get(log.related_problem_id).recorded_on}:</strong>{" "}
                            {logById.get(log.related_problem_id).symptoms ||
                              logById.get(log.related_problem_id).description}
                          </p>
                        ) : (
                          <p className="linked-record">Preventive maintenance work — no reported problem linked.</p>
                        )}
                        <p><strong>Fault / root cause:</strong> {log.description}</p>
                        {log.repair_actions && <p><strong>Work done:</strong> {log.repair_actions}</p>}
                        {log.outcome && <p><strong>Result:</strong> {log.outcome}</p>}
                      </>
                    )}
                  </div>
                  <div className="maintenance-record-actions">
                    {log.record_type === "problem" && (
                      <>
                        <span className={`chip ${log.status === "CLOSED" ? "chip-success" : "chip-warning"}`}>
                          {log.status === "CLOSED" ? "Closed" : "Open problem"}
                        </span>
                        {log.status !== "CLOSED" && (
                          <>
                            {onAskProblem && (
                              <button
                                type="button"
                                className="primary-button"
                                onClick={() => onAskProblem(log)}
                              >
                                Ask AI for solution
                              </button>
                            )}
                            <button type="button" onClick={() => startRepair(log)}>
                              Record repair solution
                            </button>
                            <button
                              type="button"
                              disabled={closingProblemId === log.id}
                              onClick={() => closeProblem(log.id)}
                            >
                              {closingProblemId === log.id ? "Closing…" : "Close without solution"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                    {log.record_type === "repair" && (
                      <span className="chip chip-success">
                        {log.related_problem_id ? "Problem solved" : "Preventive work"}
                      </span>
                    )}
                    {log.record_type === "daily" && (
                      <span className="chip">Daily update</span>
                    )}
                    <button type="button" onClick={() => setEditingLog({ ...log })}>Edit</button>
                    {isAdmin && (
                      <button type="button" className="danger-button" onClick={() => deleteLog(log)}>
                        Archive
                      </button>
                    )}
                  </div>
                </>
              )}
            </article>
          ))
        )}
      </section>
    </section>
  );
}
