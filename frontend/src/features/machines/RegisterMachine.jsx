import "./RegisterMachine.css";
import { apiFetch, responseError } from "../../shared/api";
import MachineForm from "./MachineForm";

export default function RegisterMachine({
  onRegistered,
  onCancel,
  facilities = [],
  systems = [],
  locations = [],
}) {
  async function registerMachine(payload) {
    const response = await apiFetch("/machines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await responseError(response, "Could not register the machine.");
    }
    onRegistered(await response.json());
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <h1>Register machine</h1>
          <p className="page-description">
            Create one machine record and link it to its functional system and physical location.
          </p>
        </div>
      </div>
      <section className="content-card machine-form-card">
        <MachineForm
          facilities={facilities}
          systems={systems}
          locations={locations}
          submitLabel="Register machine"
          savingLabel="Registering…"
          onSubmit={registerMachine}
          onCancel={onCancel}
        />
      </section>
    </section>
  );
}
