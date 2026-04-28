from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from .models import RoleEnum, UrgencyEnum, RequestStatusEnum, TaskStatusEnum

class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: RoleEnum
    skills: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    availability: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    average_rating: Optional[float] = None
    rating_count: Optional[int] = 0

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[RoleEnum] = None

class RequestBase(BaseModel):
    title: str
    description: str
    category: str
    lat: float
    lng: float
    urgency: UrgencyEnum = UrgencyEnum.medium

class RequestCreate(RequestBase):
    pass

class RequestResponse(RequestBase):
    id: int
    status: RequestStatusEnum
    creator_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class RequestUpdate(BaseModel):
    status: RequestStatusEnum

class TaskBase(BaseModel):
    request_id: int
    volunteer_id: int

class TaskCreate(TaskBase):
    pass

class TaskResponse(TaskBase):
    id: int
    status: TaskStatusEnum
    created_at: datetime
    updated_at: datetime
    request: Optional[RequestResponse] = None
    volunteer: Optional[UserResponse] = None

    class Config:
        from_attributes = True
        
class TaskUpdate(BaseModel):
    status: TaskStatusEnum

class RatingBase(BaseModel):
    score: int
    review: Optional[str] = None

class RatingCreate(RatingBase):
    pass

class RatingResponse(RatingBase):
    id: int
    request_id: int
    volunteer_id: int
    rater_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class ImpactReportResponse(BaseModel):
    tasks_completed: int
    unique_areas_helped: int
    total_volunteer_hours: float
