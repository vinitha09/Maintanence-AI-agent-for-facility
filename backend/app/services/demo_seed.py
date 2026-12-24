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

# machine_code -> (name, description, functional system, physical location, status)
DEMO_MACHINES = {
    "P-101": (
        "Cooling Water Pump P-101",
        "Centrifugal cooling water pump serving the packaging hall.",
        "Cooling Water System",
        "Utility Room",
        "ACTIVE",
    ),
    "P-102": (
        "Standby Cooling Water Pump P-102",
        "Standby centrifugal pump that starts automatically if P-101 trips.",
        "Cooling Water System",
        "Utility Room",
        "ACTIVE",
    ),
    "C-201": (
        "Air Compressor C-201",
        "Screw air compressor supplying instrument air.",
        "Compressed Air System",
        "Utility Room",
        "ACTIVE",
    ),
    "D-202": (
        "Refrigerated Air Dryer D-202",
        "Refrigerated dryer removing moisture from instrument air.",
        "Compressed Air System",
        "Utility Room",
        "ACTIVE",
    ),
    "M-301": (
        "Conveyor Drive Motor M-301",
        "Drive motor for packaging conveyor line 1.",
        "Packaging Line 1",
        "Packaging Hall",
        "MAINTENANCE",
    ),
    "S-302": (
        "Carton Sealer S-302",
        "Heat sealer for finished cartons on packaging line 1.",
        "Packaging Line 1",
        "Packaging Hall",
        "ACTIVE",
    ),
    "B-401": (
        "Boiler Feed Pump B-401",
        "Multistage pump feeding treated water to the steam boiler.",
        "Steam and Boiler System",
        "Boiler House",
        "ACTIVE",
    ),
    "AHU-601": (
        "Air Handling Unit AHU-601",
        "Air handling unit supplying filtered air to the packaging hall.",
        "HVAC System",
        "Rooftop Plant Area",
        "ACTIVE",
    ),
    "DG-701": (
        "Diesel Generator DG-701",
        "Standby diesel generator for essential plant loads.",
        "Emergency Power System",
        "Generator Room",
        "ACTIVE",
    ),
}

# (machine_code, recorded_on, record_type, symptoms, description,
#  repair_actions, outcome, status, related_problem_description)
# Problems contain only symptoms + what is wrong. Repairs contain fault/root
# cause + work done + result, and link to the problem they closed. Daily logs
# contain routine observations only.
DEMO_LOGS = [
    (
        'P-101', date(2024, 3, 14), 'problem',
        'Abnormal vibration and bearing housing heating up to 82 C.',
        'Pump P-101 stopped by operator due to vibration and heat at the drive-end bearing.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'P-101', date(2024, 3, 14), 'repair',
        None,
        'Repair completed for the problem reported on 2024-03-14: Pump P-101 stopped by operator due to vibration and heat at the drive-end bearing.',
        'Inspected bearing: worn and rough. Replaced drive-end bearing (6309-2RS), checked shaft alignment, refilled oil to level mark.',
        'Vibration back to normal (2.1 mm/s), temperature 54 C. Pump returned to service after 3 hours downtime.',
        'CLOSED',
        'Pump P-101 stopped by operator due to vibration and heat at the drive-end bearing.',
    ),
    (
        'P-101', date(2024, 9, 2), 'daily',
        None,
        'Monthly inspection of pump P-101. Oil dark but level correct, no leakage at mechanical seal. Observation: Slight oil darkening observed during monthly inspection. Oil sample sent for analysis. Topped up oil. Recommended oil change at next planned shutdown. Oil analysis normal. Next inspection in one month.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'P-101', date(2025, 6, 2), 'problem',
        'Vibration increased again, bearing noise, housing temperature 79 C.',
        'Repeat of March 2024 problem on pump P-101: drive-end bearing worn again after about 15 months.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'P-101', date(2025, 6, 2), 'repair',
        None,
        'Repair completed for the problem reported on 2025-06-02: Repeat of March 2024 problem on pump P-101: drive-end bearing worn again after about 15 months.',
        'Replaced drive-end bearing (6309-2RS). Found oil contaminated with water; flushed oil circuit, replaced oil, checked breather and seal. Laser alignment done.',
        'Vibration 1.8 mm/s, temperature 52 C. Root cause recorded as water contamination shortening bearing life. Recommend bearing check every 12 months and oil analysis every 6 months.',
        'CLOSED',
        'Repeat of March 2024 problem on pump P-101: drive-end bearing worn again after about 15 months.',
    ),
    (
        'P-101', date(2025, 11, 18), 'repair',
        None,
        'Planned preventive maintenance on pump P-101 as per 12-month bearing check recommendation.',
        'Bearing condition checked with vibration meter, oil changed, coupling guard refitted, foundation bolts torqued.',
        'Bearing healthy. Next bearing change planned within 12 months or earlier if vibration rises above 4.5 mm/s.',
        'CLOSED',
        None,
    ),
    (
        'C-201', date(2024, 7, 21), 'problem',
        'Compressor tripped on high discharge temperature (108 C).',
        'Air compressor C-201 tripped during afternoon shift.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'C-201', date(2024, 7, 21), 'repair',
        None,
        'Repair completed for the problem reported on 2024-07-21: Air compressor C-201 tripped during afternoon shift.',
        'Cleaned cooler fins blocked with dust, replaced air filter, checked oil level and thermostatic valve.',
        'Discharge temperature stable at 86 C. Added cooler cleaning to monthly checklist, especially in summer.',
        'CLOSED',
        'Air compressor C-201 tripped during afternoon shift.',
    ),
    (
        'C-201', date(2025, 4, 9), 'repair',
        None,
        '4000-hour service of compressor C-201.',
        'Changed oil, oil filter, separator element and air filter. Checked belts and safety valve.',
        'Compressor running normally. Next service at 8000 hours.',
        'CLOSED',
        None,
    ),
    (
        'M-301', date(2024, 12, 5), 'problem',
        'Conveyor stopped, motor tripped on overload, burning smell.',
        'Packaging conveyor drive motor M-301 tripped repeatedly.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'M-301', date(2024, 12, 5), 'repair',
        None,
        'Repair completed for the problem reported on 2024-12-05: Packaging conveyor drive motor M-301 tripped repeatedly.',
        'Found gearbox oil very low and chain jammed with packaging material. Cleared jam, refilled gearbox oil, checked motor insulation resistance (healthy).',
        'Conveyor restarted. Added weekly gearbox oil level check to operator checklist.',
        'CLOSED',
        'Packaging conveyor drive motor M-301 tripped repeatedly.',
    ),
    (
        'M-301', date(2025, 8, 27), 'daily',
        None,
        'Inspection of conveyor drive motor M-301 during line stoppage. Observation: Motor cooling fan cover damaged, fins dirty. Cleaned cooling fins, replaced damaged fan cover, greased motor bearings. Motor temperature normal. No further action.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'P-102', date(2026, 12, 18), 'daily',
        None,
        'Weekly auto-start test of standby pump P-102. Pump started on simulated low pressure and ran for 15 minutes. Checked suction pressure, discharge pressure, seal leakage, and bearing temperature. Standby pump healthy and returned to AUTO mode.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'P-102', date(2025, 10, 6), 'repair',
        None,
        'Mechanical seal leakage found on standby pump P-102. Symptoms: Water dripping from mechanical seal during standby run.',
        'Replaced mechanical seal, inspected shaft sleeve, and pressure tested the pump casing.',
        'No leakage after 2 hours running. Standby duty restored.',
        'CLOSED',
        None,
    ),
    (
        'C-201', date(2026, 12, 15), 'daily',
        None,
        'Daily check of compressor C-201. Oil level correct, no air leaks heard, cooler fan running. Observation: Discharge temperature 88 C, slightly higher than normal. Cleaned cooler inlet screen and recorded running hours. Compressor kept in service. Temperature to be watched during the next shifts.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'C-201', date(2026, 12, 20), 'problem',
        'Discharge temperature rising to 96 C during full load.',
        'Compressor C-201 temperature is increasing again during afternoon production. Similar overheating happened in July 2024 when cooler fins were blocked.',
        None,
        None,
        'OPEN',
        None,
    ),
    (
        'D-202', date(2025, 9, 11), 'problem',
        'Dew point rose to 12 C and water was found in instrument air lines.',
        'Refrigerated air dryer D-202 not removing moisture correctly.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'D-202', date(2025, 9, 11), 'repair',
        None,
        'Repair completed for the problem reported on 2025-09-11: Refrigerated air dryer D-202 not removing moisture correctly.',
        'Found automatic drain valve stuck closed. Cleaned drain strainer and replaced the drain valve.',
        'Dew point returned to 3 C. No water found at downstream drain points.',
        'CLOSED',
        'Refrigerated air dryer D-202 not removing moisture correctly.',
    ),
    (
        'D-202', date(2026, 12, 12), 'daily',
        None,
        'Daily check of air dryer D-202. Refrigerant pressure normal and automatic drain operating. Observation: Dew point stable at 2 C. Drained condensate manually and checked inlet and outlet temperatures. Dryer operating normally.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'M-301', date(2026, 12, 10), 'daily',
        None,
        'Weekly check of conveyor drive motor M-301. Chain tension normal, motor temperature 61 C. Observation: Gearbox oil level near lower mark. Topped up gearbox oil and cleaned oil sight glass. Conveyor running normally. Oil level to be checked again next week.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'M-301', date(2026, 12, 21), 'problem',
        'Gearbox oil leaking from output shaft seal; oil level dropping.',
        'Conveyor drive M-301 taken out of service because gearbox oil is leaking at the output shaft. This follows the low gearbox oil found in December 2024.',
        None,
        None,
        'OPEN',
        None,
    ),
    (
        'S-302', date(2025, 7, 8), 'repair',
        None,
        'Carton sealer S-302 producing weak seals because heater temperature stayed below 130 C. Symptoms: Sealing temperature not reaching set point.',
        'Replaced failed heater cartridge and checked thermocouple wiring.',
        'Temperature stable at 160 C and seal pull test passed.',
        'CLOSED',
        None,
    ),
    (
        'S-302', date(2026, 12, 16), 'daily',
        None,
        'Shift check of carton sealer S-302. Temperature controller set to 160 C, sealing belts clean and tracking correctly. Observation: Seal quality samples passed. Checked 10 sample cartons and cleaned sealing jaws. Sealer released for production.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'S-302', date(2026, 12, 19), 'problem',
        'Sealing temperature fluctuating between 145 C and 175 C.',
        'Carton sealer S-302 temperature is unstable and some seals are weak. Heater cartridge was replaced in July 2025 for low temperature.',
        None,
        None,
        'OPEN',
        None,
    ),
    (
        'B-401', date(2024, 6, 25), 'problem',
        'Cavitation noise and fluctuating discharge pressure.',
        'Boiler feed pump B-401 noisy with pressure fluctuation during boiler load increase.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'B-401', date(2024, 6, 25), 'repair',
        None,
        'Repair completed for the problem reported on 2024-06-25: Boiler feed pump B-401 noisy with pressure fluctuation during boiler load increase.',
        'Found suction strainer blocked with scale and debris. Cleaned strainer and checked feed tank level control.',
        'Noise stopped and discharge pressure stable. Strainer added to monthly cleaning list.',
        'CLOSED',
        'Boiler feed pump B-401 noisy with pressure fluctuation during boiler load increase.',
    ),
    (
        'B-401', date(2025, 2, 17), 'repair',
        None,
        'Boiler feed pump B-401 gland packing leaking more than normal drip rate. Symptoms: Water leakage from gland packing.',
        'Replaced gland packing rings, checked shaft sleeve, and adjusted gland follower evenly.',
        'Leakage reduced to normal drip rate. Pump returned to service.',
        'CLOSED',
        None,
    ),
    (
        'B-401', date(2026, 12, 14), 'daily',
        None,
        'Daily check of boiler feed pump B-401. Suction strainer differential pressure normal, bearing temperature 58 C. Observation: Feed pressure and vibration normal. Recorded pressure, motor current, and gland leakage. Pump operating normally.',
        None,
        None,
        'CLOSED',
        None,
    ),
    (
        'AHU-601', date(2025, 5, 20), 'repair',
        None,
        'Air handling unit AHU-601 fan belt slipping during start-up. Symptoms: Squealing noise from fan drive and low airflow.',
        'Replaced fan belt set, aligned pulleys, and set belt tension to manual specification.',
        'Airflow restored and squealing stopped.',
        'CLOSED',
        None,
    ),
    (
        'AHU-601', date(2026, 12, 17), 'problem',
        'Filter differential pressure high and packaging hall airflow low.',
        'AHU-601 filter differential pressure alarm active. Fan belt was replaced in May 2025, but filters may now be blocked.',
        None,
        None,
        'OPEN',
        None,
    ),
    (
        'DG-701', date(2025, 1, 28), 'repair',
        None,
        'Diesel generator DG-701 starting battery not charging correctly. Symptoms: Battery charger fault alarm; battery voltage low.',
        'Replaced battery charger module, load tested batteries, and checked charging voltage.',
        'Battery voltage normal and generator auto-start test passed.',
        'CLOSED',
        None,
    ),
    (
        'DG-701', date(2026, 12, 13), 'daily',
        None,
        'Diesel generator DG-701 started automatically, ran on load for 20 minutes, and stopped normally. Observation: Weekly auto-start test completed without alarms. Checked fuel level, coolant level, oil pressure, battery voltage, and charger operation. Generator ready for emergency duty.',
        None,
        None,
        'CLOSED',
        None,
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
    (
        "M-301",
        "demo-conveyor-m301-manual",
        "M-301_Conveyor_Drive_Manual.pdf",
        27,
        "Gearbox oil and shaft seal: Check gearbox oil level weekly with "
        "the conveyor stopped. Investigate any oil leak at the output shaft "
        "seal immediately; running with low oil damages gears and bearings. "
        "Replace the lip seal if oil continues to drip after cleaning and "
        "inspect the shaft surface for grooves.",
    ),
    (
        "D-202",
        "demo-dryer-d202-manual",
        "D-202_Air_Dryer_Manual.pdf",
        14,
        "High dew point troubleshooting: Confirm inlet air temperature and "
        "flow are within rating, check refrigerant pressure, and verify the "
        "automatic condensate drain opens. A stuck drain or blocked strainer "
        "allows water to pass into instrument air lines.",
    ),
    (
        "B-401",
        "demo-boiler-feed-b401-manual",
        "B-401_Boiler_Feed_Pump_Manual.pdf",
        31,
        "Cavitation: Noise, vibration, and fluctuating discharge pressure "
        "usually indicate low suction pressure. Check feed tank level, suction "
        "valve position, and strainer blockage before increasing pump speed. "
        "Clean the suction strainer monthly in scaling water service.",
    ),
    (
        "S-302",
        "demo-sealer-s302-manual",
        "S-302_Carton_Sealer_Manual.pdf",
        22,
        "Sealing temperature unstable: Check thermocouple contact and wiring, "
        "heater cartridge resistance, solid-state relay output, and controller "
        "tuning. Weak seals occur below the validated temperature range; "
        "overheating damages film and sealing belts.",
    ),
    (
        "AHU-601",
        "demo-ahu-601-manual",
        "AHU-601_Air_Handling_Unit_Manual.pdf",
        9,
        "Low airflow: Check filter differential pressure first and replace "
        "filters at the stated limit. Then inspect fan belt tension, pulley "
        "alignment, damper position, and coil fouling. Do not run with "
        "collapsed or bypassed filters.",
    ),
    (
        "DG-701",
        "demo-generator-dg701-manual",
        "DG-701_Diesel_Generator_Manual.pdf",
        12,
        "Weekly readiness test: Run the generator on load, record oil "
        "pressure, coolant temperature, battery voltage, charger operation, "
        "fuel level, and alarms. Investigate low battery voltage before "
        "returning the set to automatic standby.",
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
    for code, (name, description, system_name, location_name, status) in DEMO_MACHINES.items():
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
                "status": status,
            },
            facility_id=facility.id,
            machine_code=code,
        )
        # Keep the labelled reference plant consistent when new sample
        # fields are added; this only touches demo machines in Demo Facility.
        machine.machine_name = name
        machine.description = description
        machine.functional_system_id = systems[system_name].id
        machine.physical_location_id = locations[location_name].id
        machine.status = status
        session.add(machine)
        machines[code] = machine
        created["machines"] += int(was_created)

    new_log_ids = []
    changed_log_ids = []
    demo_log_by_key = {}
    for (
        code,
        recorded_on,
        record_type,
        symptoms,
        description,
        actions,
        outcome,
        status,
        related_problem_description,
    ) in DEMO_LOGS:
        machine = machines[code]
        related_problem = None
        if related_problem_description:
            related_problem = demo_log_by_key.get(
                (code, recorded_on, related_problem_description)
            )
        related_problem_id = related_problem.id if related_problem else None
        existing = session.exec(
            select(MaintenanceLog).where(
                MaintenanceLog.machine_id == machine.id,
                MaintenanceLog.recorded_on == recorded_on,
                MaintenanceLog.description == description,
            )
        ).first()
        if existing is not None:
            # Keep labelled demo records in the clear problem/repair/daily
            # shape even if they were seeded by an older version.
            desired = {
                "facility_id": facility.id,
                "record_type": record_type,
                "symptoms": symptoms,
                "repair_actions": actions,
                "outcome": outcome,
                "status": status,
                "related_problem_id": related_problem_id,
            }
            if any(getattr(existing, field) != value for field, value in desired.items()):
                for field, value in desired.items():
                    setattr(existing, field, value)
                session.add(existing)
                session.flush()
                changed_log_ids.append(existing.id)
            demo_log_by_key[(code, recorded_on, description)] = existing
            continue
        log = MaintenanceLog(
            machine_id=machine.id,
            facility_id=facility.id,
            record_type=record_type,
            related_problem_id=related_problem_id,
            description=description,
            symptoms=symptoms,
            repair_actions=actions,
            outcome=outcome,
            status=status,
            recorded_on=recorded_on,
        )
        session.add(log)
        session.flush()
        demo_log_by_key[(code, recorded_on, description)] = log
        new_log_ids.append(log.id)
        created["logs"] += 1

    # Demo tracking numbers are machine-wise and separate by type.
    # Example: P-101 Problem #1 and C-201 Problem #1 are different records.
    # This renumbering is limited to the labelled demo facility.
    demo_logs = session.exec(
        select(MaintenanceLog)
        .where(MaintenanceLog.facility_id == facility.id)
        .order_by(
            MaintenanceLog.machine_id,
            MaintenanceLog.record_type,
            MaintenanceLog.recorded_on,
            MaintenanceLog.id,
        )
    ).all()
    counters: dict[tuple[int, str], int] = {}
    for demo_log in demo_logs:
        key = (demo_log.machine_id, demo_log.record_type)
        counters[key] = counters.get(key, 0) + 1
        expected_number = counters[key]
        if demo_log.record_number != expected_number:
            # Avoid transient unique-index collisions while renumbering.
            demo_log.record_number = None
            session.add(demo_log)
    session.flush()
    counters = {}
    for demo_log in demo_logs:
        key = (demo_log.machine_id, demo_log.record_type)
        counters[key] = counters.get(key, 0) + 1
        demo_log.record_number = counters[key]
        session.add(demo_log)
    session.flush()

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
    log_ids_to_index = [*new_log_ids, *changed_log_ids]
    if log_ids_to_index:
        from backend.app.services.rag.indexing import index_maintenance_log

        for log_id in log_ids_to_index:
            index_maintenance_log(log_id)

    return created
