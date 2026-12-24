import { useMemo, useState } from "react";

export default function MachineForm({
  initialMachine,
  facilities = [],
  systems = [],
  locations = [],
  submitLabel,
  savingLabel = "Saving…",
  onSubmit,
  onCancel,
}) {
  const [form, setForm] = useState({
    facility_id: initialMachine?.facility_id ? String(initialMachine.facility_id) : "",
    functional_system_id: initialMachine?.functional_system_id
      ? String(initialMachine.functional_system_id)
      : "",
    physical_location_id: initialMachine?.physical_location_id
      ? String(initialMachine.physical_location_id)
      : "",
    machine_name: initialMachine?.machine_name ?? "",
    machine_code: initialMachine?.machine_code ?? "",
    description: initialMachine?.description ?? "",
    status: initialMachine?.status ?? "ACTIVE",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const facilitySystems = useMemo(
    () => systems.filter((item) => String(item.facility_id) === form.facility_id),
    [systems, form.facility_id]
  );
  const facilityLocations = useMemo(
    () => locations.filter((item) => String(item.facility_id) === form.facility_id),
    [locations, form.facility_id]
  );

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "facility_id"
        ? { functional_system_id: "", physical_location_id: "" }
        : {}),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit({
        facility_id: Number(form.facility_id),
        functional_system_id: form.functional_system_id
          ? Number(form.functional_system_id)
          : null,
        physical_location_id: form.physical_location_id
          ? Number(form.physical_location_id)
          : null,
        machine_name: form.machine_name.trim(),
        machine_code: form.machine_code.trim(),
        description: form.description.trim() || null,
        status: form.status,
      });
    } catch (requestError) {
      setError(requestError.message || "Could not save this machine.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-grid">
        <label>
          Machine name *
          <input
            name="machine_name"
            value={form.machine_name}
            onChange={handleChange}
            placeholder="e.g. Cooling Water Pump"
            maxLength={150}
            required
          />
        </label>
        <label>
          Machine code *
          <input
            name="machine_code"
            value={form.machine_code}
            onChange={handleChange}
            placeholder="e.g. P-101"
            maxLength={80}
            required
          />
        </label>
        <label>
          Facility *
          <select name="facility_id" value={form.facility_id} onChange={handleChange} required>
            <option value="">Select a facility</option>
            {facilities.map((facility) => (
              <option key={facility.id} value={facility.id}>{facility.name}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" value={form.status} onChange={handleChange}>
            <option value="ACTIVE">Active</option>
            <option value="MAINTENANCE">Under maintenance</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
        <label>
          Functional system
          <select
            name="functional_system_id"
            value={form.functional_system_id}
            onChange={handleChange}
            disabled={!form.facility_id}
          >
            <option value="">Not assigned</option>
            {facilitySystems.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label>
          Physical location
          <select
            name="physical_location_id"
            value={form.physical_location_id}
            onChange={handleChange}
            disabled={!form.facility_id}
          >
            <option value="">Not assigned</option>
            {facilityLocations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.location_type}
              </option>
            ))}
          </select>
        </label>
        <label className="full-width">
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={3}
            maxLength={4000}
            placeholder="What this machine does and where it is used…"
          />
        </label>
      </div>

      {facilities.length === 0 && (
        <p className="error-message">Create an organization and facility before adding machines.</p>
      )}
      {error && <p className="error-message" role="alert">{error}</p>}

      <div className="form-actions">
        <button
          type="submit"
          className="primary-button"
          disabled={saving || facilities.length === 0}
        >
          {saving ? savingLabel : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving}>Cancel</button>
        )}
      </div>
    </form>
  );
}
