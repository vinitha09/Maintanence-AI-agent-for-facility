import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import delete, func, text
from sqlmodel import Session, select

from backend.app.api.dependencies import AdminUser, CurrentUser, get_current_user
from backend.app.db.connection import get_session
from backend.app.models.maintenance import Machine, MaintenanceLog, SearchableChunk
from backend.app.schemas.facility import (
    MaintenanceLogCreate,
    MaintenanceLogRead,
    MaintenanceLogUpdate,
)
from backend.app.services.rag.indexing import index_maintenance_log

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/maintenance-logs",
    tags=["maintenance logs"],
    dependencies=[Depends(get_current_user)],
)



def _validate_related_problem(
    session: Session,
    *,
    machine_id: int,
    record_type: str,
    related_problem_id: int | None,
    record_id: int | None = None,
) -> MaintenanceLog | None:
    """Return the open problem a repair fixes, or reject a bad link."""
    if related_problem_id is None:
        return None
    if record_type != "repair":
        raise HTTPException(
            status_code=422,
            detail="Only a repair can be linked to a reported problem.",
        )
    if record_id is not None and related_problem_id == record_id:
        raise HTTPException(
            status_code=422,
            detail="A repair cannot be linked to itself.",
        )
    problem = session.get(MaintenanceLog, related_problem_id)
    if (
        problem is None
        or problem.is_deleted
        or problem.record_type != "problem"
        or problem.machine_id != machine_id
    ):
        raise HTTPException(
            status_code=422,
            detail="Select an open problem for this machine.",
        )
    if problem.status == "CLOSED":
        raise HTTPException(
            status_code=422,
            detail="This problem is already closed. Select an open problem.",
        )
    return problem

@router.get("", response_model=list[MaintenanceLogRead])
def list_maintenance_logs(
    session: Session = Depends(get_session),
    machine_id: int | None = None,
):
    statement = select(MaintenanceLog).where(MaintenanceLog.is_deleted.is_(False))
    if machine_id is not None:
        statement = statement.where(MaintenanceLog.machine_id == machine_id)
    return session.exec(
        statement.order_by(
            MaintenanceLog.recorded_on.desc(),
            MaintenanceLog.id.desc(),
        )
    ).all()


@router.post("", response_model=MaintenanceLogRead, status_code=201)
def create_maintenance_log(
    log_data: MaintenanceLogCreate,
    background_tasks: BackgroundTasks,
    user: CurrentUser,
    session: Session = Depends(get_session),
):
    machine = session.get(Machine, log_data.machine_id)
    if machine is None or machine.is_deleted:
        raise HTTPException(status_code=404, detail="Machine not found.")
    problem = _validate_related_problem(
        session,
        machine_id=log_data.machine_id,
        record_type=log_data.record_type,
        related_problem_id=log_data.related_problem_id,
    )
    # Serialize number assignment per facility/type so two technicians
    # cannot receive the same Problem # / Daily update # / Repair solution #.
    if session.bind is not None and session.bind.dialect.name == "postgresql":
        session.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:lock_key))"),
            {
                "lock_key": (
                    f"maintenance-log-number:{machine.facility_id}:"
                    f"{log_data.record_type}"
                )
            },
        )
    current_max = session.exec(
        select(func.max(MaintenanceLog.record_number)).where(
            MaintenanceLog.facility_id == machine.facility_id,
            MaintenanceLog.record_type == log_data.record_type,
        )
    ).one()
    record = MaintenanceLog(
        **log_data.model_dump(),
        facility_id=machine.facility_id,
        record_number=(current_max or 0) + 1,
        user_id=user.id,
        # Only problems wait for action. Daily checks and completed
        # repairs are finished records.
        status="OPEN" if log_data.record_type == "problem" else "CLOSED",
    )
    session.add(record)
    if problem is not None:
        # Saving the linked repair is the action that closes the problem;
        # users should not need a second, separate close step.
        problem.status = "CLOSED"
        session.add(problem)
    session.commit()
    session.refresh(record)
    if record.id is None:
        raise RuntimeError("The maintenance log was saved without an ID.")
    background_tasks.add_task(index_maintenance_log, record.id)
    return record


@router.get("/{record_id}", response_model=MaintenanceLogRead)
def get_maintenance_log(
    record_id: int,
    session: Session = Depends(get_session),
):
    record = session.get(MaintenanceLog, record_id)
    if record is None or record.is_deleted:
        raise HTTPException(status_code=404, detail="Maintenance record not found.")
    return record


@router.patch("/{record_id}", response_model=MaintenanceLogRead)
def update_maintenance_log(
    record_id: int,
    updates_data: MaintenanceLogUpdate,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
):
    record = session.get(MaintenanceLog, record_id)
    if record is None or record.is_deleted:
        raise HTTPException(status_code=404, detail="Maintenance record not found.")
    updates = updates_data.model_dump(exclude_unset=True)
    if not updates:
        return record
    combined = {
        "machine_id": record.machine_id,
        "record_type": record.record_type,
        "description": updates.get("description", record.description),
        "symptoms": updates.get("symptoms", record.symptoms),
        "ai_suggestion": updates.get("ai_suggestion", record.ai_suggestion),
        "repair_actions": updates.get("repair_actions", record.repair_actions),
        "outcome": updates.get("outcome", record.outcome),
        "related_problem_id": updates.get(
            "related_problem_id", record.related_problem_id
        ),
        "recorded_on": record.recorded_on,
    }
    MaintenanceLogCreate.model_validate(combined)
    problem = None
    if "related_problem_id" in updates and updates["related_problem_id"] is not None:
        problem = _validate_related_problem(
            session,
            machine_id=record.machine_id,
            record_type=record.record_type,
            related_problem_id=updates["related_problem_id"],
            record_id=record.id,
        )
    record.sqlmodel_update(updates)
    session.add(record)
    if problem is not None:
        problem.status = "CLOSED"
        session.add(problem)
    session.commit()
    session.refresh(record)
    if record.id is not None:
        background_tasks.add_task(index_maintenance_log, record.id)
    return record


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_maintenance_log(
    record_id: int,
    admin: AdminUser,
    session: Session = Depends(get_session),
):
    record = session.get(MaintenanceLog, record_id)
    if record is None or record.is_deleted:
        raise HTTPException(status_code=404, detail="Maintenance record not found.")
    record.is_deleted = True
    session.add(record)
    session.exec(
        delete(SearchableChunk).where(
            SearchableChunk.maintenance_log_id == record_id
        )
    )
    session.commit()
