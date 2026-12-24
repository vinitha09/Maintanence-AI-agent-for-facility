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
  activeProblem = null,
  onRecordRepairSolution,
  onSaveQuickDailyUpdate,
  onCreateTrackedProblem,
  onSaveAiSuggestion,
  actionStatus = "",
  actionBusy = false,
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

      {activeProblem && (
        <section className="problem-solution-banner" aria-label="Reported problem">
          <div>
            <p className="eyebrow">Reported Problem{activeProblem.record_number ? ` #${activeProblem.record_number}` : ""}</p>
            <h2>
              {activeProblem.machineName}
              {activeProblem.machineCode ? ` · ${activeProblem.machineCode}` : ""}
            </h2>
            <p><strong>Symptoms:</strong> {activeProblem.symptoms || "Not recorded"}</p>
            <p><strong>What is wrong:</strong> {activeProblem.description}</p>
            <p>
              Use the AI suggestion with this machine&apos;s history and manuals,
              do the work safely, then record the repair solution to close the problem.
            </p>
          </div>
          {onRecordRepairSolution && (
            <button type="button" onClick={onRecordRepairSolution}>
              Record repair solution
            </button>
          )}
        </section>
      )}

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
              {!loading && (
                <div className="solution-next-step">
                  {activeProblem ? (
                    <>
                      <p>
                        This AI answer is a suggested solution. Save it with the
                        tracked problem, do the work safely, then record what
                        actually fixed it. Only the actual repair solution closes
                        the problem.
                      </p>
                      <div className="maintenance-record-actions">
                        {onSaveAiSuggestion && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={onSaveAiSuggestion}
                          >
                            Save AI suggestion to problem
                          </button>
                        )}
                        {onRecordRepairSolution && (
                          <button
                            type="button"
                            className="primary-button"
                            onClick={onRecordRepairSolution}
                          >
                            Record repair solution and close problem
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        <strong>Small issue solved?</strong> Save it as a Daily
                        update; no tracked problem is needed.{" "}
                        <strong>Not solved, important, repeating, part replaced,
                        machine stopped, or expert needed?</strong> Create a
                        tracked problem so the final expert repair solution is saved.
                      </p>
                      <div className="maintenance-record-actions">
                        {onSaveQuickDailyUpdate && (
                          <button
                            type="button"
                            disabled={actionBusy || scopeType !== "machine" || !scopeId}
                            onClick={onSaveQuickDailyUpdate}
                          >
                            Solved with AI — save Daily update
                          </button>
                        )}
                        {onCreateTrackedProblem && (
                          <button
                            type="button"
                            className="primary-button"
                            disabled={actionBusy}
                            onClick={onCreateTrackedProblem}
                          >
                            Not solved / important — create tracked Problem
                          </button>
                        )}
                      </div>
                      {(scopeType !== "machine" || !scopeId) && (
                        <p className="field-help">
                          To save a Daily update, select one machine first. A tracked
                          problem can still be created and the machine selected there.
                        </p>
                      )}
                    </>
                  )}
                  {actionStatus && <p role="status">{actionStatus}</p>}
                </div>
              )}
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
                          ? `${source.machine_code ? `${source.machine_code} · ` : ""}${{ daily: "Daily update", problem: "Problem", repair: "Repair solution" }[source.record_type] ?? "Maintenance record"} #${source.record_number ?? source.log_id} · ${source.recorded_on}`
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
