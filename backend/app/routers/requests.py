from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from .. import schemas, models, database, auth, matching

router = APIRouter(prefix="/api/requests", tags=["requests"])

@router.post("/", response_model=schemas.RequestResponse)
def create_request(
    request_in: schemas.RequestCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role not in [models.RoleEnum.ngo, models.RoleEnum.admin]:
        raise HTTPException(status_code=403, detail="Only NGOs or Admins can create requests")
        
    db_request = models.Request(
        **request_in.dict(),
        creator_id=current_user.id
    )
    db.add(db_request)
    db.commit()
    db.refresh(db_request)
    return db_request

@router.get("/", response_model=List[schemas.RequestResponse])
def get_requests(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role == models.RoleEnum.admin:
        requests = db.query(models.Request).offset(skip).limit(limit).all()
    elif current_user.role == models.RoleEnum.ngo:
        requests = db.query(models.Request).filter(models.Request.creator_id == current_user.id).offset(skip).limit(limit).all()
    else:
        requests = db.query(models.Request).filter(models.Request.status == models.RequestStatusEnum.pending).offset(skip).limit(limit).all()
        
    return requests

@router.get("/ngo/impact-report", response_model=schemas.ImpactReportResponse)
def get_ngo_impact_report(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.ngo:
        raise HTTPException(status_code=403, detail="Only NGOs can access this report")
        
    completed_requests = db.query(models.Request).filter(
        models.Request.creator_id == current_user.id,
        models.Request.status == models.RequestStatusEnum.completed
    ).all()
    
    tasks_completed = len(completed_requests)
    
    unique_areas = set()
    total_hours = 0.0
    
    for req in completed_requests:
        unique_areas.add(req.category)
        for task in req.tasks:
            if task.status == models.TaskStatusEnum.completed:
                hours = (task.updated_at - task.created_at).total_seconds() / 3600.0
                total_hours += hours
                
    return schemas.ImpactReportResponse(
        tasks_completed=tasks_completed,
        unique_areas_helped=len(unique_areas),
        total_volunteer_hours=round(total_hours, 1)
    )

@router.get("/{request_id}", response_model=schemas.RequestResponse)
def get_request(
    request_id: int, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    req = db.query(models.Request).filter(models.Request.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    return req

@router.patch("/{request_id}", response_model=schemas.RequestResponse)
def update_request_status(
    request_id: int,
    status_update: schemas.RequestUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    req = db.query(models.Request).filter(models.Request.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
        
    req.status = status_update.status
    db.commit()
    db.refresh(req)
    return req

@router.get("/{request_id}/matches")
def get_request_matches(
    request_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    req = db.query(models.Request).filter(models.Request.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
        
    volunteers = db.query(models.User).filter(models.User.role == models.RoleEnum.volunteer).all()
    
    matches = matching.get_matches(req, volunteers)
    
    result = []
    for m in matches:
        result.append({
            "volunteer": schemas.UserResponse.from_orm(m["volunteer"]),
            "distance_km": m["distance_km"],
            "score": m["score"]
        })
        
    return result

@router.post("/{request_id}/rate", response_model=schemas.RatingResponse)
def rate_volunteer(
    request_id: int,
    rating_in: schemas.RatingCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role not in [models.RoleEnum.ngo, models.RoleEnum.admin]:
        raise HTTPException(status_code=403, detail="Only NGOs can rate volunteers")
        
    req = db.query(models.Request).filter(models.Request.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
        
    if req.creator_id != current_user.id and current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Not authorized to rate this request")
        
    if req.status != models.RequestStatusEnum.completed:
        raise HTTPException(status_code=400, detail="Can only rate completed requests")
        
    # Get the completed task
    task = db.query(models.Task).filter(models.Task.request_id == request_id, models.Task.status == models.TaskStatusEnum.completed).first()
    if not task:
        raise HTTPException(status_code=404, detail="No completed task found for this request")
        
    # Check if already rated
    existing_rating = db.query(models.Rating).filter(models.Rating.request_id == request_id).first()
    if existing_rating:
        raise HTTPException(status_code=400, detail="This request has already been rated")
        
    if rating_in.score < 1 or rating_in.score > 5:
        raise HTTPException(status_code=400, detail="Score must be between 1 and 5")

    new_rating = models.Rating(
        request_id=request_id,
        volunteer_id=task.volunteer_id,
        rater_id=current_user.id,
        score=rating_in.score,
        review=rating_in.review
    )
    db.add(new_rating)
    db.commit()
    db.refresh(new_rating)
    return new_rating
