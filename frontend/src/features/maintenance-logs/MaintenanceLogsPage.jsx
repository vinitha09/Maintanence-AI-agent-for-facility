import { useEffect, useMemo, useState } from "react";
import "./MaintenanceLogs.css";
import { apiFetch, responseError } from "../../shared/api";

const TODAY = new Date().toISOString().slice(0, 10);
const TYPES = [
  { id: "all", label: "All records" },
  { id: "daily", label: "Daily" },
  { id: "problem", label: "Problems" },
  { id: "repair", label: "Repairs" },
];

function typeLabel(type) {
  return { daily: "Daily log", problem: "Problem", repair: "Repair" }[type] ?? type;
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
  onLogsChanged,
}) {
  const [activeType, setActiveType] = useState("all");
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState("");
  const [saving, setSaving] = useState(false);
  const [closingProblemId, setClosingProblemId] = useState(null);
  const [editingLog, setEditingLog] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [showForm, setShowForm] = useState(openFormRequest > 0);
  const [search, setSearch] = useState("");
  const [machineFilter, setMachineFilter] = useState(initialMachineId);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    recordType: "daily",
    machineId: initialMachineId,
    date: TODAY,
    symptoms: "",
    description: "",
    repairActions: "",
    outcome: "",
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

  const visibleLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (activeType !== "all" && log.record_type !== activeType) return false;
      if (machineFilter && String(log.machine_id) !== machineFilter) return false;
      if (statusFilter && log.status !== statusFilter) return false;
      if (!query) return true;
      const machine = machines.find((item) => item.id === log.machine_id);
      return [machine?.machine_name, machine?.machine_code, log.description, log.symptoms, log.repair_actions, log.outcome]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [logs, activeType, machineFilter, statusFilter, search, machines]);

  function updateForm(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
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
      repair_actions: form.recordType === "repair" ? form.repairActions.trim() : null,
      outcome: form.recordType === "repair" ? form.outcome.trim() : null,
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
      setLogs((previous) => [data, ...previous]);
      setActiveType(form.recordType);
      setMachineFilter(String(form.machineId));
      setForm((previous) => ({
        ...previous,
        date: TODAY,
        symptoms: "",
        description: "",
        repairActions: "",
        outcome: "",
      }));
      setShowForm(false);
    } catch (err) {
      setLogsError(err.message || "Could not connect to the backend.");
    } finally {
      setSaving(false);
    }
  }

  async function closeProblem(logId) {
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
            Daily checks, reported problems, and completed repairs in one history.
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
              <p>Choose the record type. Only the needed fields are shown.</p>
            </div>
          </div>
          <div className="log-form-grid">
            <label>
              Record type
              <select
                value={form.recordType}
                onChange={(event) => updateForm("recordType", event.target.value)}
              >
                <option value="daily">Daily log</option>
                <option value="problem">Report problem</option>
                <option value="repair">Record repair</option>
              </select>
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

            <label className="full-width">
              {form.recordType === "daily"
                ? "Observations"
                : form.recordType === "problem"
                  ? "Problem description"
                  : "Fault / problem found"}
              <textarea
                value={form.description}
                onChange={(event) => updateForm("description", event.target.value)}
                placeholder={
                  form.recordType === "daily"
                    ? "Inspections, machine condition, unusual noise, temperature, or other observations…"
                    : "What happened, when it started, and what was observed…"
                }
                rows={4}
                required
              />
            </label>

            {form.recordType === "repair" && (
              <>
                <label className="full-width">
                  Repair actions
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
              {saving ? "Saving…" : "Save record"}
            </button>
            <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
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
            placeholder="Search machine, symptom, repair, outcome…"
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
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="CLOSED">Closed</option>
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
                  <strong>{machineName(log.machine_id)} · {log.recorded_on}</strong>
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
                        Repair actions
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
                      {log.recorded_on} · {typeLabel(log.record_type)}
                      {machineCode(log.machine_id) ? ` · ${machineCode(log.machine_id)}` : ""}
                    </p>
                    <strong>{machineName(log.machine_id)}</strong>
                    {log.symptoms && <p><strong>Symptoms:</strong> {log.symptoms}</p>}
                    {log.description && <p>{log.description}</p>}
                    {log.repair_actions && <p><strong>Repair:</strong> {log.repair_actions}</p>}
                    {log.outcome && <p><strong>Outcome:</strong> {log.outcome}</p>}
                  </div>
                  <div className="maintenance-record-actions">
                    {log.record_type === "problem" && (
                      <>
                        <span className={`chip ${log.status === "CLOSED" ? "chip-success" : "chip-warning"}`}>
                          {log.status === "CLOSED" ? "Closed" : "Open"}
                        </span>
                        {log.status !== "CLOSED" && (
                          <button type="button" disabled={closingProblemId === log.id} onClick={() => closeProblem(log.id)}>
                            {closingProblemId === log.id ? "Closing…" : "Close problem"}
                          </button>
                        )}
                      </>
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
