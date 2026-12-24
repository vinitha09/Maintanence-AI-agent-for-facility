import "./AskAIPage.css";

const SCOPES = [
  { id: "machine", label: "Machine" },
  { id: "functional_system", label: "System" },
  { id: "physical_location", label: "Location" },
  { id: "facility", label: "Facility" },
];

const EXAMPLES = [
  "What failed before on this machine?",
  "The motor is overheating. What should I check first?",
  "When was the bearing last changed?",
  "What does the manual say about vibration?",
];

export default function AskAIPage({
  question,
  setQuestion,
  answer,
  streaming,
  sources,
  loading,
  error,
  onAsk,
  machines,
  facilities,
  systems,
  locations,
  machinesLoading,
  scopeType,
  setScopeType,
  scopeId,
  setScopeId,
}) {
  const itemsByScope = {
    machine: machines.map((item) => ({
      id: item.id,
      name: item.machine_name ?? item.name,
      detail: item.machine_code ?? item.machine_type,
    })),
    functional_system: systems.map((item) => ({
      id: item.id,
      name: item.name,
      detail: facilities.find((facility) => facility.id === item.facility_id)?.name,
    })),
    physical_location: locations.map((item) => ({
      id: item.id,
      name: item.name,
      detail: item.location_type,
    })),
    facility: facilities.map((item) => ({ id: item.id, name: item.name })),
  };
  const items = itemsByScope[scopeType] ?? [];
  const scopeLabel = SCOPES.find((scope) => scope.id === scopeType)?.label ?? "Machine";

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <h1>Ask AI</h1>
          <p className="page-description">
            Search maintenance history and manuals. Answers show their sources.
          </p>
        </div>
      </div>

      <div className="ask-layout">
        <form className="ask-page-card ask-form" onSubmit={onAsk}>
          <div>
            <label id="ask-scope-label">Search within</label>
            <div className="scope-options" role="group" aria-labelledby="ask-scope-label">
              {SCOPES.map((scope) => (
                <button
                  key={scope.id}
                  type="button"
                  className={scopeType === scope.id ? "active" : ""}
                  aria-pressed={scopeType === scope.id}
                  onClick={() => {
                    setScopeType(scope.id);
                    setScopeId("");
                  }}
                >
                  {scope.label}
                </button>
              ))}
            </div>
          </div>

          <label>
            {scopeLabel}
            <select
              value={scopeId}
              onChange={(event) => setScopeId(event.target.value)}
              disabled={machinesLoading}
              required
            >
              <option value="">
                {machinesLoading ? "Loading…" : `Select a ${scopeLabel.toLowerCase()}`}
              </option>
              {items.map((item) => (
                <option key={item.id} value={String(item.id)}>
                  {item.name}{item.detail ? ` — ${item.detail}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Question
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Describe the symptom or ask about past work…"
              rows={5}
              required
            />
          </label>

          <div className="example-questions" aria-label="Example questions">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" onClick={() => setQuestion(example)}>
                {example}
              </button>
            ))}
          </div>

          {error && <p className="error-message" role="alert">{error}</p>}

          <button
            type="submit"
            className="ask-button"
            disabled={loading || !scopeId || !question.trim()}
          >
            {loading ? "Searching records and manuals…" : "Ask AI"}
          </button>
          <p className="answer-empty">
            AI guidance is not a verified repair instruction. Follow approved
            safety procedures and consult a qualified technician for hazardous work.
          </p>
        </form>

        <section className="answer-panel" aria-live="polite" aria-busy={loading || streaming}>
          <h2>Answer</h2>
          {loading && !answer ? (
            <p className="thinking-status" role="status">
              <span className="thinking-indicator" aria-hidden="true" />
              Searching maintenance history and manuals…
            </p>
          ) : answer ? (
            <>
              <p className="answer-text">{answer}</p>
              {sources.length > 0 && (
                <>
                  <h3>Sources</h3>
                  <ul className="sources-list">
                    {sources.map((source, index) => (
                      <li
                        key={
                          source.source_type === "maintenance_log"
                            ? `log-${source.log_id}`
                            : `manual-${source.filename}-${source.page_number}-${index}`
                        }
                      >
                        {source.source_type === "maintenance_log"
                          ? `Maintenance log #${source.log_id} · ${source.record_type} · ${source.recorded_on}`
                          : `${source.filename} · page ${source.page_number}`}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p className="answer-empty">
              Select a machine, system, location, or facility and ask a question.
              The answer will appear here with the records and manual pages used.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
