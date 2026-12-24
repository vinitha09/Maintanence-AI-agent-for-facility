import "./LandingPage.css";
import Icon from "../shared/Icon";

const LIVE_TODAY = [
  {
    title: "Ask AI with sources",
    text: "Ask about a machine, system, location, or facility. Search uses embeddings plus full-text matching and returns the records and manual pages used.",
  },
  {
    title: "Machine details",
    text: "Open any machine to see its identity, facility, system, location, manuals, complete maintenance timeline, and an Ask AI box scoped to that machine.",
  },
  {
    title: "PDF manual search",
    text: "Upload a manual for a machine. Pages are extracted, chunked, embedded, and searched with the maintenance logs.",
  },
  {
    title: "Role-based access",
    text: "Admin and user accounts, email verification, invitations, approval flow, and a one-click demo with sample plant data.",
  },
];

const BUILDING_NEXT = [
  "Scan paper logbooks (OCR + human review, original page kept as proof)",
  "Work orders: assign, track, close — closure writes into machine history",
  "Preventive reminders before parts fail, e.g. bearing change due",
  "QR code on each machine to open its details from the shop floor",
  "Audit trail, approvals, and reports for management and auditors",
];

const STEPS = [
  {
    title: "Record the work",
    text: "Technicians write daily updates and problems against a specific machine, ask AI for a solution, then record the repair solution that closed it.",
  },
  {
    title: "Link the manuals",
    text: "PDF manuals are attached to machines and indexed page by page.",
  },
  {
    title: "Ask a question",
    text: "When a fault appears, search past incidents and manual pages for that machine or system.",
  },
  {
    title: "Check the sources",
    text: "The answer cites maintenance logs and manual pages, so an engineer can verify it before acting.",
  },
];

export default function LandingPage({ onSignIn, onDemo, demoBusy, demoError, theme, onToggleTheme }) {
  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="landing-brand">
          <span className="landing-brand-icon" aria-hidden="true"><Icon name="wrench" size={17} /></span>
          <div>
            <strong>Maintenance AI</strong>
            <span>Plant maintenance records</span>
          </div>
        </div>
        <div className="landing-nav-actions">
          <a
            className="landing-link"
            href="https://github.com/vinitha09/Maintanence-AI-agent-for-facility"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          <button type="button" className="theme-toggle" onClick={onToggleTheme}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button type="button" className="landing-button" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      </header>

      <section className="landing-hero">
        <div>
        <p className="landing-eyebrow">For plants with paper logbooks</p>
        <h1>Maintenance history your team can search.</h1>
        <p className="landing-lead">
          Record daily updates, problems, and repair solutions for each machine. Link its
          manuals. When a fault repeats, ask what happened before and get an
          answer with the old logs and manual pages cited.
        </p>
        <div className="landing-cta">
          <button
            type="button"
            className="landing-button landing-button-large"
            onClick={onDemo}
            disabled={demoBusy}
          >
            {demoBusy ? "Opening demo…" : "Try the live demo"}
          </button>
          <button type="button" className="landing-button" onClick={onSignIn}>
            Sign in
          </button>
          <a className="landing-link landing-link-large" href="#how-it-works">
            How it works
          </a>
        </div>
        {demoError && (
          <p className="landing-demo-error" role="alert">
            {demoError}
          </p>
        )}
        <p className="landing-demo-note">
          Demo data: 9 machines, 32 maintenance records, open problems, and
          8 sample manuals. No account needed.
        </p>
        </div>

        <aside className="landing-example" aria-label="Example question and answer">
          <div className="landing-example-head">
            <span>machine: P-101</span>
            <span>sample data</span>
          </div>
          <div className="landing-example-body">
          <p className="landing-example-q">
            <span>Technician asks</span>
            “Pump P-101 is vibrating and heating. What should I check?”
          </p>
          <p className="landing-example-a">
            <span>Maintenance AI answers</span>
            This happened in March 2024 and June 2025 — both times the drive-end
            bearing was worn. Check bearing clearance first, then lubrication.
            <em> Sources: maintenance log 2024-03-14, log 2025-06-02, manual p. 42.</em>
          </p>
          </div>
        </aside>
      </section>

      <section className="landing-section" id="how-it-works">
        <h2>How it works</h2>
        <div className="landing-steps">
          {STEPS.map((step, index) => (
            <article key={step.title} className="landing-card">
              <span className="landing-step-number">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <h2>Live today</h2>
        <div className="landing-grid">
          {LIVE_TODAY.map((item) => (
            <article key={item.title} className="landing-card">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-two-col">
        <div>
          <h2>Building next</h2>
          <ul className="landing-list">
            {BUILDING_NEXT.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Built with</h2>
          <ul className="landing-list">
            <li>React frontend, FastAPI backend</li>
            <li>PostgreSQL + pgvector hybrid retrieval (embeddings + full-text, Reciprocal Rank Fusion)</li>
            <li>Gemini API streaming answers with sources</li>
            <li>Docker deployment, role-based auth, email verification</li>
          </ul>
        </div>
      </section>

      <footer className="landing-footer">
        <p>
          Maintenance AI — built by Vinitha Pothula. Targeting manufacturing plants
          that still depend on paper logbooks, senior engineers' memory, and
          scattered spreadsheets.
        </p>
        <button type="button" className="landing-button" onClick={onSignIn}>
          Sign in
        </button>
      </footer>
    </main>
  );
}
