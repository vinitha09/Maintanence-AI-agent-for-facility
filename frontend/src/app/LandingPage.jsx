import "./LandingPage.css";

const LIVE_TODAY = [
  {
    title: "Ask AI with sources",
    text: "Technicians ask about a machine, a functional system, or a whole facility. Hybrid search over maintenance history and manuals, streamed answers with citations.",
  },
  {
    title: "Machine details",
    text: "Open any machine to see its identity, facility, system, location, manuals, complete maintenance timeline, and an Ask AI box scoped to that machine.",
  },
  {
    title: "Manuals that answer back",
    text: "Upload PDF manuals once. They are extracted, chunked, embedded, and searchable alongside your maintenance logs.",
  },
  {
    title: "Role-based access",
    text: "Admin and user accounts, email verification, invitations, and approval flow — built for real plants, not just a demo.",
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
    title: "Digitize the logbooks",
    text: "Years of paper records become structured, searchable history — per machine and per functional system.",
  },
  {
    title: "Technician asks the AI",
    text: "Past incidents and manual pages are searched instantly. Suggestions come with sources, or the AI honestly escalates to a senior engineer.",
  },
  {
    title: "Run the work in one system",
    text: "Work orders, parts, safety, and history connected — closing a job updates everything at once.",
  },
  {
    title: "Prevent the next failure",
    text: "Reminders based on time, running hours, and failure history, so maintenance happens before breakdown.",
  },
];

export default function LandingPage({ onSignIn, onDemo, demoBusy, demoError }) {
  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="landing-brand">
          <span className="landing-brand-icon" aria-hidden="true">⚙</span>
          <div>
            <strong>Maintenance AI</strong>
            <span>Industrial Intelligence</span>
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
          <button type="button" className="landing-button" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      </header>

      <section className="landing-hero">
        <p className="landing-eyebrow">CONNECTED MAINTENANCE MEMORY</p>
        <h1>An AI maintenance engineer that remembers everything your plant ever did.</h1>
        <p className="landing-lead">
          Many plants still write daily maintenance work in paper logbooks. When a
          machine fails, engineers search old books for hours. Maintenance AI turns
          that history into instant, cited answers — and connects it to the daily
          work, so every job makes the next job faster.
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
            How it works ↓
          </a>
        </div>
        {demoError && (
          <p className="landing-demo-error" role="alert">
            {demoError}
          </p>
        )}
        <p className="landing-demo-note">
          The demo opens a sample plant with machines, maintenance history, and
          manuals. Try asking: “Pump P-101 is vibrating and heating. What
          should I check?”
        </p>

        <div className="landing-example" aria-label="Example question and answer">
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
      </section>

      <section className="landing-section" id="how-it-works">
        <h2>How it works</h2>
        <div className="landing-steps">
          {STEPS.map((step, index) => (
            <article key={step.title} className="landing-card">
              <span className="landing-step-number">{index + 1}</span>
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
          Sign in to the app
        </button>
      </footer>
    </main>
  );
}
