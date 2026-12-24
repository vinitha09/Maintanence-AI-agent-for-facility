"""Idempotent sample plant data for the public demo account.

Everything created here is clearly labelled as demo/sample data. Running the
seed again does not duplicate records: existing demo organization, machines,
and logs (matched by machine + date + description) are reused.
"""

from datetime import date

from sqlmodel import Session, select

from backend.app.models.maintenance import (
    Facility,
    FunctionalSystem,
    Machine,
    MachineManual,
    MaintenanceLog,
    Organization,
    PhysicalLocation,
    SearchableChunk,
)

DEMO_ORG_NAME = "Demo Plant (Sample Data)"
DEMO_FACILITY_NAME = "Demo Facility"

# machine_code -> (name, description, functional system, physical location)
DEMO_MACHINES = {
    "P-101": (
        "Cooling Water Pump P-101",
        "Centrifugal cooling water pump serving the packaging hall.",
        "Cooling Water System",
        "Utility Room",
    ),
    "C-201": (
        "Air Compressor C-201",
        "Screw air compressor supplying instrument air.",
        "Compressed Air System",
        "Utility Room",
    ),
    "M-301": (
        "Conveyor Drive Motor M-301",
        "Drive motor for packaging conveyor line 1.",
        "Packaging Line 1",
        "Packaging Hall",
    ),
}

# (machine_code, recorded_on, record_type, symptoms, description,
#  repair_actions, outcome, status)
DEMO_LOGS = [
    (
        "P-101", date(2024, 3, 14), "BREAKDOWN",
        "Abnormal vibration and bearing housing heating up to 82 C.",
        "Pump P-101 stopped by operator due to vibration and heat at the "
        "drive-end bearing.",
        "Inspected bearing: worn and rough. Replaced drive-end bearing "
        "(6309-2RS), checked shaft alignment, refilled oil to level mark.",
        "Vibration back to normal (2.1 mm/s), temperature 54 C. Pump "
        "returned to service after 3 hours downtime.",
        "CLOSED",
    ),
    (
        "P-101", date(2024, 9, 2), "INSPECTION",
        "Slight oil darkening observed during monthly inspection.",
        "Monthly inspection of pump P-101. Oil dark but level correct, "
        "no leakage at mechanical seal.",
        "Oil sample sent for analysis. Topped up oil. Recommended oil "
        "change at next planned shutdown.",
        "Oil analysis normal. Next inspection in one month.",
        "CLOSED",
    ),
    (
        "P-101", date(2025, 6, 2), "BREAKDOWN",
        "Vibration increased again, bearing noise, housing temperature 79 C.",
        "Repeat of March 2024 problem on pump P-101: drive-end bearing "
        "worn again after about 15 months.",
        "Replaced drive-end bearing (6309-2RS). Found oil contaminated "
        "with water; flushed oil circuit, replaced oil, checked breather "
        "and seal. Laser alignment done.",
        "Vibration 1.8 mm/s, temperature 52 C. Root cause recorded as "
        "water contamination shortening bearing life. Recommend bearing "
        "check every 12 months and oil analysis every 6 months.",
        "CLOSED",
    ),
    (
        "P-101", date(2025, 11, 18), "PREVENTIVE",
        "No abnormal symptoms. Planned preventive maintenance.",
        "Planned preventive maintenance on pump P-101 as per 12-month "
        "bearing check recommendation.",
        "Bearing condition checked with vibration meter, oil changed, "
        "coupling guard refitted, foundation bolts torqued.",
        "Bearing healthy. Next bearing change planned within 12 months "
        "or earlier if vibration rises above 4.5 mm/s.",
        "CLOSED",
    ),
    (
        "C-201", date(2024, 7, 21), "BREAKDOWN",
        "Compressor tripped on high discharge temperature (108 C).",
        "Air compressor C-201 tripped during afternoon shift.",
        "Cleaned cooler fins blocked with dust, replaced air filter, "
        "checked oil level and thermostatic valve.",
        "Discharge temperature stable at 86 C. Added cooler cleaning to "
        "monthly checklist, especially in summer.",
        "CLOSED",
    ),
    (
        "C-201", date(2025, 4, 9), "PREVENTIVE",
        "Running hours reached 4000 since last service.",
        "4000-hour service of compressor C-201.",
        "Changed oil, oil filter, separator element and air filter. "
        "Checked belts and safety valve.",
        "Compressor running normally. Next service at 8000 hours.",
        "CLOSED",
    ),
    (
        "M-301", date(2024, 12, 5), "BREAKDOWN",
        "Conveyor stopped, motor tripped on overload, burning smell.",
        "Packaging conveyor drive motor M-301 tripped repeatedly.",
        "Found gearbox oil very low and chain jammed with packaging "
        "material. Cleared jam, refilled gearbox oil, checked motor "
        "insulation resistance (healthy).",
        "Conveyor restarted. Added weekly gearbox oil level check to "
        "operator checklist.",
        "CLOSED",
    ),
    (
        "M-301", date(2025, 8, 27), "INSPECTION",
        "Motor cooling fan cover damaged, fins dirty.",
        "Inspection of conveyor drive motor M-301 during line stoppage.",
        "Cleaned cooling fins, replaced damaged fan cover, greased "
        "motor bearings.",
        "Motor temperature normal. No further action.",
        "CLOSED",
    ),
]

DEMO_MANUAL_CHUNKS = [
    (
        "P-101",
        "demo-pump-p101-manual",
        "P-101_Pump_Manual.pdf",
        42,
        "Bearing maintenance: Check drive-end bearing clearance and "
        "condition every 12 months. Replace the bearing if vibration "
        "exceeds 4.5 mm/s, if abnormal noise is heard, or if bearing "
        "housing temperature exceeds 80 C. Use bearing type 6309-2RS. "
        "Always check oil for water contamination, which sharply "
        "reduces bearing life.",
    ),
    (
        "P-101",
        "demo-pump-p101-manual",
        "P-101_Pump_Manual.pdf",
        43,
        "Troubleshooting vibration: Common causes are worn bearings, "
        "misalignment, cavitation, and loose foundation bolts. Check "
        "bearing condition first, then laser alignment, then suction "
        "pressure and strainer condition.",
    ),
    (
        "C-201",
        "demo-compressor-c201-manual",
        "C-201_Compressor_Manual.pdf",
        18,
        "High discharge temperature: Clean cooler fins monthly, "
        "especially in dusty environments. Replace the air filter when "
        "pressure drop exceeds the limit. Service oil, oil filter and "
        "separator element every 4000 running hours.",
    ),
]


def _get_or_create(session: Session, model, defaults: dict, **filters):
    existing = session.exec(select(model).filter_by(**filters)).first()
    if existing is not None:
        return existing, False
    record = model(**filters, **defaults)
    session.add(record)
    session.flush()
    return record, True


def ensure_demo_data(session: Session) -> dict:
    """Create the demo plant if missing. Returns counts of new records."""
    created = {"machines": 0, "logs": 0, "manuals": 0, "manual_chunks": 0}
    org, _ = _get_or_create(
        session,
        Organization,
        {"description": "Sample data for trying Maintenance AI. Not a real plant."},
        name=DEMO_ORG_NAME,
    )
    facility, _ = _get_or_create(
        session,
        Facility,
        {"description": "Demo facility with sample machines and history."},
        organization_id=org.id,
        name=DEMO_FACILITY_NAME,
    )

    systems = {}
    locations = {}
    machines = {}
    for code, (name, description, system_name, location_name) in DEMO_MACHINES.items():
        if system_name not in systems:
            systems[system_name], _ = _get_or_create(
                session,
                FunctionalSystem,
                {"description": f"Demo functional system: {system_name}."},
                facility_id=facility.id,
                parent_id=None,
                name=system_name,
            )
        if location_name not in locations:
            locations[location_name], _ = _get_or_create(
                session,
                PhysicalLocation,
                {"description": f"Demo location: {location_name}."},
                facility_id=facility.id,
                parent_id=None,
                name=location_name,
                location_type="ROOM",
            )
        machine, was_created = _get_or_create(
            session,
            Machine,
            {
                "machine_name": name,
                "description": description,
                "functional_system_id": systems[system_name].id,
                "physical_location_id": locations[location_name].id,
                "status": "ACTIVE",
            },
            facility_id=facility.id,
            machine_code=code,
        )
        machines[code] = machine
        created["machines"] += int(was_created)

    new_log_ids = []
    for code, recorded_on, record_type, symptoms, description, actions, outcome, status in DEMO_LOGS:
        machine = machines[code]
        existing = session.exec(
            select(MaintenanceLog).where(
                MaintenanceLog.machine_id == machine.id,
                MaintenanceLog.recorded_on == recorded_on,
                MaintenanceLog.description == description,
            )
        ).first()
        if existing is not None:
            continue
        log = MaintenanceLog(
            machine_id=machine.id,
            record_type=record_type,
            description=description,
            symptoms=symptoms,
            repair_actions=actions,
            outcome=outcome,
            status=status,
            recorded_on=recorded_on,
        )
        session.add(log)
        session.flush()
        new_log_ids.append(log.id)
        created["logs"] += 1

    demo_manuals = {}
    for code, document_id, filename, page_number, text in DEMO_MANUAL_CHUNKS:
        machine = machines[code]
        if document_id not in demo_manuals:
            manual, was_created = _get_or_create(
                session,
                MachineManual,
                {
                    "machine_id": machine.id,
                    "filename": filename,
                    # Demo manuals are indexed sample text, not uploaded files.
                    "file_path": f"demo/{filename}",
                },
                document_id=document_id,
            )
            demo_manuals[document_id] = manual
            created["manuals"] += int(was_created)
        manual = demo_manuals[document_id]
        existing = session.exec(
            select(SearchableChunk).where(
                SearchableChunk.source_type == "manual",
                SearchableChunk.source_id == document_id,
                SearchableChunk.page_number == page_number,
            )
        ).first()
        if existing is not None:
            if existing.manual_id is None:
                existing.manual_id = manual.id
                session.add(existing)
            continue
        session.add(
            SearchableChunk(
                facility_id=facility.id,
                machine_id=machine.id,
                source_type="manual",
                source_id=document_id,
                chunk_index=page_number,
                manual_id=manual.id,
                document_id=document_id,
                filename=filename,
                page_number=page_number,
                text=text,
            )
        )
        created["manual_chunks"] += 1

    session.commit()

    # Embeddings are best-effort: full-text retrieval works without them.
    # Imported lazily so importing this module does not load the
    # embedding model or require a database configuration.
    if new_log_ids:
        from backend.app.services.rag.indexing import index_maintenance_log

        for log_id in new_log_ids:
            index_maintenance_log(log_id)

    return created
