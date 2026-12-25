
import { useEffect, useState } from "react";
import "./App.css";
import AuthPage from "./AuthPage";
import LandingPage from "./LandingPage";
import AdminUsersPage from "./AdminUsersPage";
import RegisterMachine from "../features/machines/RegisterMachine";
import MachinesPage from "../features/machines/MachinesPage";
import MachinePassportPage from "../features/machines/MachinePassportPage";
import ManualsPage from "../features/manuals/ManualsPage";
import MaintenanceLogs from "../features/maintenance-logs/MaintenanceLogsPage";
import AskAIPage from "../features/assistant/AskAIPage";
import HierarchyPage from "../features/hierarchy/HierarchyPage";
import { apiFetch, responseError } from "../shared/api";
import Icon from "../shared/Icon";

function recordTypeLabel(type) {
  return {
    daily: "Daily update",
    problem: "Problem",
    repair: "Repair solution",
  }[type] ?? type;
}

function recordLabel(log) {
  return log?.record_number
    ? `${recordTypeLabel(log.record_type)} #${log.record_number}`
    : recordTypeLabel(log?.record_type);
}

function extractMachines(data) {
  const list = Array.isArray(data)
    ? data
    : data?.machines ??
      data?.data?.machines ??
      data?.data ??
      data?.items ??
      data?.results ??
      data?.records ??
      data?.assets ??
      [];

  if (!Array.isArray(list)) return [];

  return list
    .filter((machine) => machine && typeof machine === "object")
    .map((machine) => ({
      ...machine,
      id: machine.id,
      name:
        machine.machine_name ??
        machine.name ??
        machine.machineName ??
        machine.asset_name ??
        "Unnamed machine",
      machine_type:
        machine.machine_code ??
        machine.machine_type ??
        machine.type ??
        machine.machineType ??
        "",
    }))
    .filter((machine) => machine.id != null);
}

function App() {
  const [page, setPage] = useState("dashboard");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [machines, setMachines] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [systems, setSystems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [machinesLoading, setMachinesLoading] = useState(true);
  const [scopeType, setScopeType] = useState("machine");
  const [scopeId, setScopeId] = useState("");
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showAuth, setShowAuth] = useState(() =>
    new URLSearchParams(window.location.search).has("auth")
  );
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [maintenanceLogs, setMaintenanceLogs] = useState([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logMachineId, setLogMachineId] = useState("");
  const [logFormRequest, setLogFormRequest] = useState(0);
  const [manualMachineId, setManualMachineId] = useState("");
  const [activeProblem, setActiveProblem] = useState(null);
  const [repairProblemForForm, setRepairProblemForForm] = useState(null);
  const [problemDraftForForm, setProblemDraftForForm] = useState(null);
  const [askActionStatus, setAskActionStatus] = useState("");
  const [askActionBusy, setAskActionBusy] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = window.localStorage.getItem("maintenance-ai-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("maintenance-ai-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }

  function goToPage(nextPage) {
    setError("");
    setMobileNavOpen(false);
    setActiveProblem(null);
    setRepairProblemForForm(null);
    setProblemDraftForForm(null);
    setAskActionStatus("");
    setPage(nextPage);
  }

  function askAiForProblem(problem) {
    const machine = machines.find((item) => item.id === problem.machine_id);
    const machineName = machine?.machine_name ?? "this machine";
    const machineCode = machine?.machine_code ?? "";
    const problemForAi = { ...problem, machineName, machineCode };
    const problemQuestion = [
      `A problem has been reported for ${machineName}${machineCode ? ` (${machineCode})` : ""}.`,
      `Symptoms: ${problem.symptoms || "Not recorded."}`,
      `What is wrong: ${problem.description}`,
      "Using this machine's maintenance history and manuals, suggest the most likely causes, safe checks to do first, and a step-by-step repair solution. Mention parts that may be needed, what result confirms the problem is solved, and when to stop and escalate instead of repairing.",
    ].join("\n");
    setActiveProblem(problemForAi);
    setRepairProblemForForm(null);
    setQuestion(problemQuestion);
    setScopeType("machine");
    setScopeId(String(problem.machine_id));
    setMobileNavOpen(false);
    setPage("ask");
    handleAsk(
      { preventDefault() {} },
      { scopeType: "machine", scopeId: problem.machine_id },
      problemQuestion
    );
  }

  function recordRepairSolutionForActiveProblem() {
    if (!activeProblem) return;
    setRepairProblemForForm(activeProblem);
    setLogMachineId(String(activeProblem.machine_id));
    setLogFormRequest((value) => value + 1);
    setMobileNavOpen(false);
    setPage("maintenance");
  }

  function openAddLog(machineId = "") {
    setLogMachineId(machineId ? String(machineId) : "");
    setLogFormRequest((value) => value + 1);
    goToPage("maintenance");
  }

  async function saveQuickAiDailyUpdate() {
    if (scopeType !== "machine" || !scopeId || !answer.trim()) return;
    setAskActionBusy(true);
    setAskActionStatus("");
    const description = [
      `Quick AI help: ${question.trim()}`,
      "Technician confirmed the small issue was solved with AI guidance. No tracked problem was created.",
      `AI guidance used: ${answer.trim()}`,
    ]
      .join("\n\n")
      .slice(0, 3900);
    try {
      const response = await apiFetch("/maintenance-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: Number(scopeId),
          record_type: "daily",
          description,
          recorded_on: new Date().toISOString().slice(0, 10),
        }),
      });
      if (!response.ok) {
        throw await responseError(response, "Could not save the Daily update.");
      }
      const saved = await response.json();
      setMaintenanceLogs((previous) => [saved, ...previous]);
      setAskActionStatus(`Saved as ${recordLabel(saved)}. No tracked problem was created.`);
    } catch (requestError) {
      setAskActionStatus(requestError.message || "Could not save the Daily update.");
    } finally {
      setAskActionBusy(false);
    }
  }

  function createTrackedProblemFromAi() {
    setProblemDraftForForm({
      machineId: scopeType === "machine" ? scopeId : "",
      symptoms: question.trim().slice(0, 2000),
      description: question.trim(),
      aiSuggestion: answer.trim().slice(0, 8000),
    });
    setRepairProblemForForm(null);
    setLogMachineId(scopeType === "machine" ? String(scopeId) : "");
    setLogFormRequest((value) => value + 1);
    setMobileNavOpen(false);
    setPage("maintenance");
  }

  async function saveAiSuggestionToProblem() {
    if (!activeProblem || !answer.trim()) return;
    setAskActionBusy(true);
    setAskActionStatus("");
    try {
      const response = await apiFetch(`/maintenance-logs/${activeProblem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_suggestion: answer.trim().slice(0, 8000) }),
      });
      if (!response.ok) {
        throw await responseError(response, "Could not save the AI suggestion.");
      }
      const saved = await response.json();
      setActiveProblem((previous) =>
        previous ? { ...previous, ai_suggestion: saved.ai_suggestion } : previous
      );
      setMaintenanceLogs((previous) =>
        previous.map((log) => (log.id === saved.id ? saved : log))
      );
      setAskActionStatus(
        `AI suggestion saved with ${recordLabel(saved)}. It will close only after the actual repair solution is recorded.`
      );
    } catch (requestError) {
      setAskActionStatus(requestError.message || "Could not save the AI suggestion.");
    } finally {
      setAskActionBusy(false);
    }
  }

  async function handleDemoLogin() {
    setDemoBusy(true);
    setDemoError("");
    try {
      const response = await apiFetch("/auth/demo-login", { method: "POST" });
      if (!response.ok) {
        throw await responseError(
          response,
          "The demo could not be opened. Please try again in a moment."
        );
      }
      const data = await response.json();
      setError("");
      setUser(data.user);
    } catch (requestError) {
      setDemoError(
        requestError.message ||
          "The demo could not be opened. Please try again in a moment."
      );
    } finally {
      setDemoBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadSession() {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await apiFetch("/auth/me", {
          retry: false,
          signal: controller.signal,
        });
        if (response.ok) {
          const currentUser = await response.json();
          if (active) setUser(currentUser);
        }
      } catch (requestError) {
        if (active && requestError.name !== "AbortError") {
          setError(`Could not connect to the authentication service: ${requestError.message}`);
        }
      } finally {
        window.clearTimeout(timeout);
        if (active) setAuthLoading(false);
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadWorkspace() {
      if (!user) {
        setMachinesLoading(false);
        return;
      }
      setMachinesLoading(true);
      try {
        const paths = [
          "/machines",
          "/organizations",
          "/facilities",
          "/hierarchy/functional-systems",
          "/hierarchy/physical-locations",
          "/maintenance-logs",
        ];
        const responses = await Promise.all(paths.map((path) => apiFetch(path)));
        for (const response of responses) {
          if (!response.ok) {
            throw await responseError(response, "Could not load workspace data.");
          }
        }
        const [
          machineData,
          organizationData,
          facilityData,
          systemData,
          locationData,
          logData,
        ] = await Promise.all(responses.map((response) => response.json()));
        if (!active) return;
        setMachines(extractMachines(machineData));
        setOrganizations(organizationData);
        setFacilities(facilityData);
        setSystems(systemData);
        setLocations(locationData);
        setMaintenanceLogs(Array.isArray(logData) ? logData : []);
      } catch (err) {
        if (active) setError(err.message || "Could not connect to the backend.");
      } finally {
        if (active) setMachinesLoading(false);
      }
    }
    loadWorkspace();
    return () => {
      active = false;
    };
  }, [workspaceVersion, user]);

  async function handleLogout() {
    try {
      const response = await apiFetch("/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw await responseError(response, "Could not end the session.");
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUser(null);
      setPage("dashboard");
      setMachines([]);
      setMaintenanceLogs([]);
    }
  }

  async function handleAsk(
    event,
    requestedScope = { scopeType, scopeId },
    questionOverride
  ) {
    event.preventDefault();
    const questionToAsk = (questionOverride ?? question).trim();

    if (!questionToAsk) {
      setError("Please enter a maintenance question.");
      return;
    }

    if (!requestedScope.scopeId) {
      setError("Please select a machine or hierarchy scope first.");
      return;
    }

    setLoading(true);
    setError("");
    setAskActionStatus("");
    setAnswer("");
    setSources([]);

    try {
      const response = await apiFetch("/manuals/search/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          scope_type: requestedScope.scopeType,
          scope_id: Number(requestedScope.scopeId),
          question: questionToAsk,
          top_k: 3,
        }),
      });

      if (!response.ok) {
        throw await responseError(response, "Failed to get an answer.");
      }

      if (!response.body) {
        throw new Error(
          "This browser does not support streaming AI responses."
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamedAnswer = "";
      let streamFinished = false;

      async function handleEvent(block) {
        let eventName = "message";
        const dataLines = [];
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
        if (dataLines.length === 0) return;

        const data = JSON.parse(dataLines.join("\n"));
        if (eventName === "sources") {
          setSources(data.sources ?? []);
        } else if (eventName === "token") {
          streamedAnswer += data.text;
          setAnswer(streamedAnswer);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } else if (eventName === "error") {
          throw new Error(data.detail || "The AI response stream failed.");
        } else if (eventName === "done") {
          streamFinished = true;
        }
      }

      try {
        while (!streamFinished) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.match(/\r?\n\r?\n/);
          while (boundary) {
            const block = buffer.slice(0, boundary.index);
            buffer = buffer.slice(boundary.index + boundary[0].length);
            await handleEvent(block);
            if (streamFinished) break;
            boundary = buffer.match(/\r?\n\r?\n/);
          }
        }

        buffer += decoder.decode();
        if (buffer.trim()) await handleEvent(buffer);
      } finally {
        reader.releaseLock();
      }

      if (!streamFinished) {
        throw new Error("The AI response stream ended unexpectedly.");
      }

      if (!streamedAnswer.trim() || streamedAnswer.trim().toLowerCase() === "null") {
        throw new Error("The AI returned an empty response. Please try again.");
      }
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }

  function handleRegistered(machine) {
    if (!machine?.id) {
      setError(
        "Machine registered, but the server did not return its ID."
      );
      return;
    }

    const normalizedMachine = extractMachines([machine])[0];
    setMachines((previous) => {
      const exists = previous.some(
        (item) => String(item.id) === String(normalizedMachine.id)
      );

      if (exists) {
        return previous.map((item) =>
          String(item.id) === String(normalizedMachine.id)
            ? normalizedMachine
            : item
        );
      }

      return [...previous, normalizedMachine];
    });

    setScopeType("machine");
    setScopeId(String(normalizedMachine.id));
    setSelectedMachineId(normalizedMachine.id);
    setError("");
    setPage("passport");
  }

  function handleMachineChanged(machine) {
    setMachines((previous) => {
      if (machine.deleted) {
        return previous.filter((item) => item.id !== machine.id);
      }
      const normalizedMachine = extractMachines([machine])[0];
      return previous.some((item) => item.id === normalizedMachine.id)
        ? previous.map((item) =>
            item.id === normalizedMachine.id ? normalizedMachine : item
          )
        : [...previous, normalizedMachine];
    });
  }

  if (authLoading) {
    return <main className="auth-page">Checking your session…</main>;
  }
  if (!user && !showAuth) {
    return (
      <LandingPage
        onSignIn={() => setShowAuth(true)}
        onDemo={handleDemoLogin}
        demoBusy={demoBusy}
        demoError={demoError}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }
  if (!user) {
    return (
      <AuthPage
        theme={theme}
        onToggleTheme={toggleTheme}
        notice={error}
        onAuthenticated={(authenticatedUser) => {
          setError("");
          setUser(authenticatedUser);
        }}
      />
    );
  }

  const mainNavigation = [
    { id: "dashboard", icon: "dashboard", label: "Dashboard" },
    { id: "machines", icon: "machine", label: "Machines" },
    { id: "maintenance", icon: "logs", label: "Maintenance Logs" },
    { id: "ask", icon: "ask", label: "Ask AI" },
    { id: "manuals", icon: "manual", label: "Manuals" },
  ].filter(
    (item) =>
      user.role === "ADMIN" ||
      user.is_approved ||
      user.is_invited ||
      item.id !== "ask"
  );
  const manageNavigation = [
    { id: "hierarchy", icon: "structure", label: "Facility structure" },
    ...(user.role === "ADMIN"
      ? [{ id: "users", icon: "users", label: "User management" }]
      : []),
  ];
  const canUseAiAndRegister =
    user.role === "ADMIN" || user.is_approved || user.is_invited;
  const selectedMachine =
    machines.find((machine) => machine.id === selectedMachineId) ?? null;
  const openProblems = maintenanceLogs.filter(
    (log) => log.record_type === "problem" && log.status !== "CLOSED"
  );
  const machinesUnderMaintenance = machines.filter(
    (machine) => machine.status === "MAINTENANCE"
  );
  const recentLogs = [...maintenanceLogs]
    .sort((a, b) => String(b.recorded_on).localeCompare(String(a.recorded_on)))
    .slice(0, 6);
  const machineById = (id) => machines.find((machine) => machine.id === id);

  return (
    <div className="app">
      {mobileNavOpen && (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-icon"><Icon name="wrench" size={17} /></span>
          <div>
            <h2>Maintenance AI</h2>
            <p>Plant maintenance records</p>
          </div>
        </div>

        <p className="sidebar-section-label">Workspace</p>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {mainNavigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${
                page === item.id ||
                (page === "passport" && item.id === "machines") ||
                (page === "register" && item.id === "machines")
                  ? "active"
                  : ""
              }`}
              onClick={() => goToPage(item.id)}
            >
              <span className="nav-icon"><Icon name={item.icon} /></span>
              {item.label}
            </button>
          ))}
        </nav>

        <p className="sidebar-section-label">Manage</p>
        <nav className="sidebar-nav" aria-label="Management navigation">
          {manageNavigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => goToPage(item.id)}
            >
              <span className="nav-icon"><Icon name={item.icon} /></span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="status-dot" />
            <strong title={user.name}>{user.name}</strong>
          </div>
          <div className="sidebar-footer-actions">
            <button type="button" className="theme-toggle" onClick={toggleTheme}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button type="button" onClick={handleLogout}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="mobile-topbar">
          <div className="mobile-brand">
            <span className="brand-icon"><Icon name="wrench" size={16} /></span>
            Maintenance AI
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </header>
        {!canUseAiAndRegister && (
          <div className="approval-notice" role="status">
            Your account is awaiting administrator approval. You can view and
            edit existing records; AI assistance and machine registration will
            be available after approval.
          </div>
        )}
        {page === "ask" && canUseAiAndRegister && (
          <AskAIPage
            question={question}
            setQuestion={setQuestion}
            answer={answer}
            streaming={loading && Boolean(answer)}
            sources={sources}
            loading={loading}
            error={error}
            onAsk={handleAsk}
            machines={machines}
            facilities={facilities}
            systems={systems}
            locations={locations}
            machinesLoading={machinesLoading}
            scopeType={scopeType}
            setScopeType={setScopeType}
            scopeId={scopeId}
            setScopeId={setScopeId}
            activeProblem={activeProblem}
            onRecordRepairSolution={recordRepairSolutionForActiveProblem}
            onSaveQuickDailyUpdate={saveQuickAiDailyUpdate}
            onCreateTrackedProblem={createTrackedProblemFromAi}
            onSaveAiSuggestion={saveAiSuggestionToProblem}
            actionStatus={askActionStatus}
            actionBusy={askActionBusy}
          />
        )}
        {page === "machines" && (
          <MachinesPage
            machines={machines}
            facilities={facilities}
            systems={systems}
            locations={locations}
            logs={maintenanceLogs}
            isAdmin={user.role === "ADMIN"}
            canRegister={canUseAiAndRegister}
            onRegister={() => setPage("register")}
            onChanged={handleMachineChanged}
            onOpenPassport={(machine) => {
              setError("");
              setSelectedMachineId(machine.id);
              setPage("passport");
            }}
          />
        )}
        {page === "passport" && selectedMachine && (
          <MachinePassportPage
            machine={selectedMachine}
            facilityName={
              facilities.find(
                (item) => item.id === selectedMachine.facility_id
              )?.name
            }
            systemName={
              systems.find(
                (item) => item.id === selectedMachine.functional_system_id
              )?.name
            }
            locationName={
              locations.find(
                (item) => item.id === selectedMachine.physical_location_id
              )?.name
            }
            canUseAi={canUseAiAndRegister}
            onBack={() => setPage("machines")}
            onAddLog={() => openAddLog(selectedMachine.id)}
            onOpenManuals={() => {
              setManualMachineId(String(selectedMachine.id));
              goToPage("manuals");
            }}
            onAskMachine={(passportQuestion) => {
              setQuestion(passportQuestion);
              setScopeType("machine");
              setScopeId(String(selectedMachine.id));
              setPage("ask");
              handleAsk(
                { preventDefault() {} },
                { scopeType: "machine", scopeId: selectedMachine.id },
                passportQuestion
              );
            }}
          />
        )}
        {page === "passport" && !selectedMachine && !machinesLoading && (
          <section className="page-content">
            <p className="error-message" role="alert">
              This machine could not be found. It may have been archived.
            </p>
            <button type="button" onClick={() => setPage("machines")}>
              Back to Machines
            </button>
          </section>
        )}
        {page === "manuals" && (
          <ManualsPage
            key={manualMachineId || "all-manuals"}
            machines={machines}
            initialMachineId={manualMachineId}
            loadingMachines={machinesLoading}
            isAdmin={user.role === "ADMIN"}
          />
        )}
        {page === "maintenance" && (
          <MaintenanceLogs
            key={`${logFormRequest}-${logMachineId}-${repairProblemForForm?.id ?? "none"}-${problemDraftForForm ? "draft" : "nodraft"}`}
            machines={machines}
            facilities={facilities}
            systems={systems}
            locations={locations}
            machinesLoading={machinesLoading}
            isAdmin={user.role === "ADMIN"}
            initialMachineId={logMachineId}
            openFormRequest={logFormRequest}
            initialRepairProblem={repairProblemForForm}
            initialProblemDraft={problemDraftForForm}
            onAskProblem={canUseAiAndRegister ? askAiForProblem : undefined}
            onLogsChanged={setMaintenanceLogs}
          />
        )}
        {page === "register" && canUseAiAndRegister && (
          <RegisterMachine
            onCancel={() => setPage("machines")}
            onRegistered={handleRegistered}
            facilities={facilities}
            systems={systems}
            locations={locations}
          />
        )}
        {page === "hierarchy" && (
          <HierarchyPage
            organizations={organizations}
            facilities={facilities}
            machines={machines}
            systems={systems}
            locations={locations}
            isAdmin={user.role === "ADMIN"}
            onChanged={() => setWorkspaceVersion((version) => version + 1)}
          />
        )}
        {page === "users" && user.role === "ADMIN" && (
          <AdminUsersPage currentUser={user} />
        )}
        {page === "dashboard" && (
          <section className="page-content">
            <div className="dashboard-header">
              <div>
                <h1>Dashboard</h1>
                <p>Machine status, open problems, and recent maintenance work.</p>
              </div>
              <div className="quick-actions">
                {canUseAiAndRegister && (
                  <>
                    <button type="button" className="primary-button" onClick={() => goToPage("ask")}>
                      Ask AI
                    </button>
                    <button type="button" onClick={() => openAddLog()}>
                      Add record
                    </button>
                    <button type="button" onClick={() => goToPage("register")}>
                      Register machine
                    </button>
                  </>
                )}
              </div>
            </div>

            <section className="dashboard-stats" aria-label="Maintenance summary">
              <article className="dashboard-stat">
                <p className="stat-label">Machines</p>
                <p className="stat-value">{machinesLoading ? "…" : machines.length}</p>
                <span className="stat-note">Registered equipment</span>
              </article>
              <article className="dashboard-stat">
                <p className="stat-label">Under maintenance</p>
                <p className="stat-value">{machinesLoading ? "…" : machinesUnderMaintenance.length}</p>
                <span className="stat-note">Current machine status</span>
              </article>
              <article className="dashboard-stat">
                <p className="stat-label">Open problems</p>
                <p className="stat-value">{machinesLoading ? "…" : openProblems.length}</p>
                <span className="stat-note">Reported and not closed</span>
              </article>
              <article className="dashboard-stat">
                <p className="stat-label">Maintenance records</p>
                <p className="stat-value">{machinesLoading ? "…" : maintenanceLogs.length}</p>
                <span className="stat-note">Daily updates, problems, and repair solutions</span>
              </article>
            </section>

            <div className="dashboard-grid">
              <article className="dashboard-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recent activity</h2>
                    <p>Latest records across all machines.</p>
                  </div>
                  <button type="button" onClick={() => goToPage("maintenance")}>View logs</button>
                </div>
                {recentLogs.length === 0 ? (
                  <div className="empty-state">
                    No maintenance records yet. Add the first daily update, problem, or repair solution.
                  </div>
                ) : (
                  <div className="activity-list">
                    {recentLogs.map((log) => {
                      const machine = machineById(log.machine_id);
                      return (
                        <button
                          type="button"
                          className="activity-row"
                          key={log.id}
                          onClick={() => {
                            if (!machine) return;
                            setSelectedMachineId(machine.id);
                            goToPage("passport");
                          }}
                        >
                          <time>{log.recorded_on}</time>
                          <span>
                            <strong>{recordLabel(log)} · {machine?.machine_name ?? "Machine"}</strong>
                            <span>{log.description}</span>
                          </span>
                          <span className={`chip ${log.record_type === "problem" && log.status !== "CLOSED" ? "chip-warning" : ""}`}>
                            {log.record_type === "problem" ? (log.status === "CLOSED" ? "Problem closed" : "Open problem") : recordLabel(log)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </article>

              <aside className="dashboard-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Needs attention</h2>
                    <p>Open problems and machines under maintenance.</p>
                  </div>
                </div>
                {openProblems.length === 0 && machinesUnderMaintenance.length === 0 ? (
                  <div className="empty-state">Nothing needs attention right now.</div>
                ) : (
                  <div className="attention-list">
                    {openProblems.slice(0, 4).map((log) => (
                      <div className="attention-item" key={`problem-${log.id}`}>
                        <strong>{recordLabel(log)} · {machineById(log.machine_id)?.machine_name ?? "Machine"}</strong>
                        <p>{log.symptoms || log.description}</p>
                        {canUseAiAndRegister && (
                          <button type="button" onClick={() => askAiForProblem(log)}>
                            Ask AI for solution
                          </button>
                        )}
                      </div>
                    ))}
                    {machinesUnderMaintenance.slice(0, 4).map((machine) => (
                      <div className="attention-item" key={`machine-${machine.id}`}>
                        <strong>{machine.machine_name} · {machine.machine_code}</strong>
                        <p>Status is under maintenance.</p>
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            </div>
            {error && <p className="error-message">{error}</p>}
          </section>
        )}

        <footer className="app-footer">
          Maintenance AI · Machine history, manuals, and cited AI answers
        </footer>
      </main>
    </div>
  );
}

export default App;
