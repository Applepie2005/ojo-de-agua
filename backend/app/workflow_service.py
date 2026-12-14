from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import WorkflowRun, WorkflowRunStep
from app.workflow_tracking import WORKFLOW_STEP_LABELS, WORKFLOW_STEP_ORDER


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def create_workflow_run(db: Session, parcel_id: int) -> WorkflowRun:
    run = WorkflowRun(parcel_id=parcel_id, status="queued", current_step=WORKFLOW_STEP_ORDER[0])
    db.add(run)
    db.flush()
    for step_key in WORKFLOW_STEP_ORDER:
        db.add(
            WorkflowRunStep(
                run_id=run.id,
                step_key=step_key,
                status="pending",
                message=WORKFLOW_STEP_LABELS[step_key],
            )
        )
    db.commit()
    db.refresh(run)
    return run


def get_run_or_404(db: Session, run_id: int) -> WorkflowRun:
    run = db.scalar(select(WorkflowRun).where(WorkflowRun.id == run_id).options(selectinload(WorkflowRun.steps)))
    if not run:
        from fastapi import HTTPException, status

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ejecucion de workflow no encontrada")
    return run


def _mark_prior_steps_ok(db: Session, run: WorkflowRun, step_key: str) -> None:
    if step_key not in WORKFLOW_STEP_ORDER:
        return
    target_index = WORKFLOW_STEP_ORDER.index(step_key)
    for prior_key in WORKFLOW_STEP_ORDER[:target_index]:
        prior = db.scalar(
            select(WorkflowRunStep).where(WorkflowRunStep.run_id == run.id, WorkflowRunStep.step_key == prior_key)
        )
        if prior and prior.status in {"pending", "running"}:
            prior.status = "ok"
            prior.updated_at = utc_now()


def set_run_step(
    db: Session,
    run: WorkflowRun,
    step_key: str,
    status: str,
    message: str | None = None,
    detail: str | None = None,
) -> WorkflowRunStep:
    if status == "running":
        _mark_prior_steps_ok(db, run, step_key)
    step = db.scalar(select(WorkflowRunStep).where(WorkflowRunStep.run_id == run.id, WorkflowRunStep.step_key == step_key))
    if not step:
        step = WorkflowRunStep(run_id=run.id, step_key=step_key)
        db.add(step)
    step.status = status
    if message is not None:
        step.message = message
    if detail is not None:
        step.detail = detail
    step.updated_at = utc_now()
    run.current_step = step_key
    if status == "running" and run.status in {"queued", "running"}:
        run.status = "running"
    db.commit()
    db.refresh(step)
    return step


def finish_run(db: Session, run: WorkflowRun, status: str, error_message: str | None = None) -> WorkflowRun:
    run.status = status
    run.error_message = error_message if status == "failed" else None
    run.finished_at = utc_now()
    db.commit()
    db.refresh(run)
    return run