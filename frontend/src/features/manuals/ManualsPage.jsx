import { useEffect, useMemo, useState } from "react";
import "./ManualsPage.css";
import { apiFetch, responseError } from "../../shared/api";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function ManualsPage({
  machines = [],
  loadingMachines,
  isAdmin,
  initialMachineId = "",
}) {
  const [manuals, setManuals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [machineFilter, setMachineFilter] = useState(initialMachineId);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadMachineId, setUploadMachineId] = useState(initialMachineId);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  async function loadManuals(showLoading = false) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/manuals");
      if (!response.ok) throw await responseError(response, "Could not load manuals.");
      const data = await response.json();
      setManuals(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadInitialManuals() {
      try {
        const response = await apiFetch("/manuals");
        if (!response.ok) throw await responseError(response, "Could not load manuals.");
        const data = await response.json();
        if (active) setManuals(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setError(err.message || "Could not connect to the backend.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitialManuals();
    return () => { active = false; };
  }, []);

  const visibleManuals = useMemo(() => {
    const query = search.trim().toLowerCase();
    return manuals.filter((manual) => {
      if (machineFilter && String(manual.machine_id) !== machineFilter) return false;
      if (!query) return true;
      const machine = machines.find((item) => item.id === manual.machine_id);
      return [manual.filename, machine?.machine_name, machine?.machine_code]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [manuals, machineFilter, search, machines]);

  async function uploadManual(event) {
    event.preventDefault();
    if (!uploadMachineId || !file) return;
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("machine_id", uploadMachineId);
      body.append("file", file);
      const response = await apiFetch("/manuals/upload", { method: "POST", body });
      if (!response.ok) throw await responseError(response, "Could not upload this manual.");
      setFile(null);
      event.currentTarget.reset();
      setShowUpload(false);
      setMachineFilter(String(uploadMachineId));
      await loadManuals(true);
    } catch (err) {
      setError(err.message || "Could not upload this manual.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteManual(manual) {
    if (!window.confirm(`Delete the manual "${manual.filename}"?`)) return;
    setError("");
    try {
      const response = await apiFetch(`/manuals/${manual.id}`, { method: "DELETE" });
      if (!response.ok) throw await responseError(response, "Could not delete this manual.");
      setManuals((previous) => previous.filter((item) => item.id !== manual.id));
    } catch (err) {
      setError(err.message || "Could not delete this manual.");
    }
  }

  async function openManual(manual) {
    const newWindow = window.open("", "_blank");
    if (!newWindow) {
      setError("Allow pop-ups to open this manual.");
      return;
    }
    try {
      const fileUrl = manual.file_url || `/manuals/${manual.document_id}/file`;
      const response = await apiFetch(fileUrl);
      if (!response.ok) throw await responseError(response, "Could not open this manual.");
      const objectUrl = URL.createObjectURL(await response.blob());
      newWindow.location.href = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch (err) {
      newWindow.close();
      setError(err.message || "Could not open this manual.");
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <h1>Manuals</h1>
          <p className="page-description">
            PDF manuals linked to machines and indexed for Ask AI.
          </p>
        </div>
        {isAdmin && (
          <div className="page-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowUpload((value) => !value)}
            >
              {showUpload ? "Close upload" : "Upload manual"}
            </button>
          </div>
        )}
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}

      {isAdmin && showUpload && (
        <form className="content-card upload-panel" onSubmit={uploadManual}>
          <div className="panel-heading">
            <div>
              <h2>Upload PDF manual</h2>
              <p>The PDF will be extracted, chunked, and indexed for cited AI answers.</p>
            </div>
          </div>
          <div className="upload-grid">
            <label>
              Machine
              <select
                value={uploadMachineId}
                onChange={(event) => setUploadMachineId(event.target.value)}
                disabled={loadingMachines}
                required
              >
                <option value="">Select a machine</option>
                {machines.map((machine) => (
                  <option key={machine.id} value={String(machine.id)}>
                    {machine.machine_name} · {machine.machine_code}
                  </option>
                ))}
              </select>
            </label>
            <label>
              PDF file
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                required
              />
            </label>
            <button type="submit" className="primary-button" disabled={uploading || !file || !uploadMachineId}>
              {uploading ? "Uploading and indexing…" : "Upload"}
            </button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <label className="field field-grow">
          Search manuals
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search filename, machine name, or code…"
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
      </div>

      <section className="content-card manuals-table" aria-label="Manual library">
        {loading ? (
          <p className="manuals-empty">Loading manuals…</p>
        ) : visibleManuals.length === 0 ? (
          <p className="manuals-empty">
            {manuals.length === 0
              ? "No manuals are linked yet. Upload a PDF manual for a machine."
              : "No manuals match the current search and filter."}
          </p>
        ) : (
          visibleManuals.map((manual) => {
            const machine = machines.find((item) => item.id === manual.machine_id);
            const isDemoManual = String(manual.document_id).startsWith("demo-");
            return (
              <article className="manual-item" key={manual.id}>
                <div className="manual-file-icon">PDF</div>
                <div className="manual-file-info">
                  <h3>{manual.filename}</h3>
                  <p>
                    {machine ? `${machine.machine_name} · ${machine.machine_code}` : "Unknown machine"}
                    {isDemoManual
                      ? " · Sample manual indexed for AI"
                      : manual.uploaded_at
                        ? ` · Uploaded ${formatDate(manual.uploaded_at)}`
                        : ""}
                  </p>
                </div>
                {!isDemoManual && (
                  <button type="button" onClick={() => openManual(manual)}>Open PDF</button>
                )}
                {isAdmin && !isDemoManual && (
                  <button type="button" className="danger-button" onClick={() => deleteManual(manual)}>
                    Delete
                  </button>
                )}
              </article>
            );
          })
        )}
      </section>
    </section>
  );
}
