from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from .. import schemas, models, database, auth

router = APIRouter(prefix="/api/users", tags=["users"])

@router.get("/volunteers", response_model=List[schemas.UserResponse])
def get_volunteers(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    users = db.query(models.User).filter(models.User.role == models.RoleEnum.volunteer).offset(skip).limit(limit).all()
    return users

@router.post("/tasks", response_model=schemas.TaskResponse)
def assign_task(
    task_in: schemas.TaskCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Only admins can assign tasks")
        
    req = db.query(models.Request).filter(models.Request.id == task_in.request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
        
    vol = db.query(models.User).filter(models.User.id == task_in.volunteer_id).first()
    if not vol:
        raise HTTPException(status_code=404, detail="Volunteer not found")
        
    # Create task
    db_task = models.Task(**task_in.dict())
    db.add(db_task)
    
    # Update request status
    req.status = models.RequestStatusEnum.assigned
    
    db.commit()
    db.refresh(db_task)
    return db_task

@router.get("/tasks", response_model=List[schemas.TaskResponse])
def get_my_tasks(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role == models.RoleEnum.volunteer:
        tasks = db.query(models.Task).filter(models.Task.volunteer_id == current_user.id).all()
        return tasks
    elif current_user.role == models.RoleEnum.admin:
        tasks = db.query(models.Task).all()
        return tasks
    else:
        raise HTTPException(status_code=403, detail="Not authorized")

@router.patch("/tasks/{task_id}", response_model=schemas.TaskResponse)
def update_task_status(
    task_id: int,
    status_update: schemas.TaskUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    if current_user.role != models.RoleEnum.admin and task.volunteer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    task.status = status_update.status
    
    # Also update request status depending on task status
    req = db.query(models.Request).filter(models.Request.id == task.request_id).first()
    if status_update.status == models.TaskStatusEnum.accepted:
        req.status = models.RequestStatusEnum.in_progress
    elif status_update.status == models.TaskStatusEnum.completed:
        req.status = models.RequestStatusEnum.completed
        
    db.commit()
    db.refresh(task)
    return task
