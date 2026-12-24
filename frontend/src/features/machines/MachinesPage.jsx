import { useMemo, useState } from "react";
import { apiFetch, responseError } from "../../shared/api";
import MachineForm from "./MachineForm";
import "./MachinesPage.css";

function statusLabel(status) {
  return {
    ACTIVE: "Active",
    MAINTENANCE: "Under maintenance",
    INACTIVE: "Inactive",
  }[status] ?? status;
}

export default function MachinesPage({
  machines,
  facilities,
  systems,
  locations,
  logs = [],
  isAdmin,
  canRegister,
  onRegister,
  onChanged,
  onOpenPassport,
}) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const visibleMachines = useMemo(() => {
    const query = search.trim().toLowerCase();
    return machines.filter((machine) => {
      if (facilityFilter && String(machine.facility_id) !== facilityFilter) return false;
      if (statusFilter && machine.status !== statusFilter) return false;
      if (!query) return true;
      const facility = facilities.find((item) => item.id === machine.facility_id)?.name;
      const system = systems.find((item) => item.id === machine.functional_system_id)?.name;
      const location = locations.find((item) => item.id === machine.physical_location_id)?.name;
      return [machine.machine_name, machine.machine_code, machine.description, facility, system, location]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [machines, facilities, systems, locations, search, facilityFilter, statusFilter]);

  async function saveMachine(payload) {
    const response = await apiFetch(`/machines/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await responseError(response, "Could not update this machine.");
    }
    onChanged(await response.json());
    setEditing(null);
  }

  async function archiveMachine(machine) {
    if (!window.confirm(`Archive ${machine.machine_name}? Its maintenance history and manuals will be preserved.`)) {
      return;
    }
    setError("");
    try {
      const response = await apiFetch(`/machines/${machine.id}`, { method: "DELETE" });
      if (!response.ok) throw await responseError(response, "Could not archive this machine.");
      onChanged({ id: machine.id, deleted: true });
    } catch (requestError) {
      setError(requestError.message || "Could not archive this machine.");
    }
  }

  function machineStats(machineId) {
    const machineLogs = logs.filter((log) => log.machine_id === machineId);
    const openProblems = machineLogs.filter(
      (log) => log.record_type === "problem" && log.status !== "CLOSED"
    ).length;
    const lastLog = [...machineLogs].sort((a, b) =>
      String(b.recorded_on).localeCompare(String(a.recorded_on))
    )[0];
    return { records: machineLogs.length, openProblems, lastLog: lastLog?.recorded_on };
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <h1>Machines</h1>
          <p className="page-description">
            Equipment records linked to facility, functional system, and physical location.
          </p>
        </div>
        {canRegister && (
          <div className="page-actions">
            <button type="button" className="primary-button" onClick={onRegister}>
              Register machine
            </button>
          </div>
        )}
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}

      {editing && (
        <section className="content-card machine-form-card">
          <div className="panel-heading">
            <div>
              <h2>Edit {editing.machine_name}</h2>
              <p>Update identity, status, system, and location.</p>
            </div>
          </div>
          <MachineForm
            key={editing.id}
            initialMachine={editing}
            facilities={facilities}
            systems={systems}
            locations={locations}
            submitLabel="Save changes"
            onSubmit={saveMachine}
            onCancel={() => setEditing(null)}
          />
        </section>
      )}

      <div className="toolbar">
        <label className="field field-grow">
          Search machines
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, code, system, location…"
          />
        </label>
        <label className="field">
          Facility
          <select value={facilityFilter} onChange={(event) => setFacilityFilter(event.target.value)}>
            <option value="">All facilities</option>
            {facilities.map((facility) => (
              <option key={facility.id} value={String(facility.id)}>{facility.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="MAINTENANCE">Under maintenance</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
      </div>

      {visibleMachines.length === 0 ? (
        <div className="empty-state">
          {machines.length === 0
            ? "No machines have been registered yet."
            : "No machines match the current search and filters."}
        </div>
      ) : (
        <div className="machine-grid">
          {visibleMachines.map((machine) => {
            const stats = machineStats(machine.id);
            return (
              <article className="machine-card" key={machine.id}>
                <div className="machine-card-head">
                  <div>
                    <h2>{machine.machine_name}</h2>
                    <div className="machine-code">{machine.machine_code}</div>
                  </div>
                  <span className={`chip status-${String(machine.status).toLowerCase()}`}>
                    {statusLabel(machine.status)}
                  </span>
                </div>

                <dl className="machine-meta">
                  <div>
                    <dt>Facility</dt>
                    <dd>{facilities.find((item) => item.id === machine.facility_id)?.name ?? "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt>System</dt>
                    <dd>{systems.find((item) => item.id === machine.functional_system_id)?.name ?? "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{locations.find((item) => item.id === machine.physical_location_id)?.name ?? "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt>Records</dt>
                    <dd>{stats.records}{stats.lastLog ? ` · last ${stats.lastLog}` : ""}</dd>
                  </div>
                  <div>
                    <dt>Open problems</dt>
                    <dd>{stats.openProblems}</dd>
                  </div>
                </dl>

                <div className="machine-card-actions">
                  <button type="button" className="primary-button" onClick={() => onOpenPassport(machine)}>
                    View details
                  </button>
                  <details className="machine-menu">
                    <summary aria-label={`More actions for ${machine.machine_name}`}>•••</summary>
                    <div className="machine-menu-popover">
                      <button type="button" onClick={() => setEditing(machine)}>Edit machine</button>
                      {isAdmin && (
                        <button type="button" className="danger-button" onClick={() => archiveMachine(machine)}>
                          Archive
                        </button>
                      )}
                    </div>
                  </details>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
