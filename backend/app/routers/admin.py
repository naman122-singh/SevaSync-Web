from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime
import io
import csv

from .. import schemas, models, database, auth

router = APIRouter(prefix="/api/admin", tags=["admin"])

@router.get("/report/monthly")
def generate_monthly_report(
    year: int,
    month: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role != models.RoleEnum.admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    start_date = datetime(year, month, 1)
    if month == 12:
        end_date = datetime(year + 1, 1, 1)
    else:
        end_date = datetime(year, month + 1, 1)
        
    # Get all completed tasks in this month
    tasks = db.query(models.Task).filter(
        models.Task.status == models.TaskStatusEnum.completed,
        models.Task.updated_at >= start_date,
        models.Task.updated_at < end_date
    ).all()
    
    # Generate CSV
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Task ID", "Request Title", "Category", "Volunteer Name", "NGO Name", "Completed At", "Rating Score", "Review"])
    
    for task in tasks:
        req = task.request
        vol = task.volunteer
        ngo = req.creator
        
        # Get rating if exists
        rating = db.query(models.Rating).filter(models.Rating.request_id == req.id).first()
        rating_score = rating.score if rating else "Not Rated"
        review = rating.review if rating else ""
        
        writer.writerow([
            task.id,
            req.title,
            req.category,
            vol.name,
            ngo.name,
            task.updated_at.strftime("%Y-%m-%d %H:%M:%S"),
            rating_score,
            review
        ])
        
    output.seek(0)
    
    filename = f"SevaSync_Report_{year}_{month:02d}.csv"
    headers = {
        'Content-Disposition': f'attachment; filename="{filename}"'
    }
    
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers=headers)
