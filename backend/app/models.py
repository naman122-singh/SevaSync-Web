from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Text, Enum
from sqlalchemy.orm import relationship
import enum
from datetime import datetime
from .database import Base

class RoleEnum(str, enum.Enum):
    admin = "admin"
    volunteer = "volunteer"
    ngo = "ngo"

class UrgencyEnum(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"

class RequestStatusEnum(str, enum.Enum):
    pending = "pending"
    assigned = "assigned"
    in_progress = "in_progress"
    completed = "completed"

class TaskStatusEnum(str, enum.Enum):
    assigned = "assigned"
    accepted = "accepted"
    rejected = "rejected"
    completed = "completed"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(Enum(RoleEnum), default=RoleEnum.volunteer)
    
    # Volunteer specific
    skills = Column(Text, nullable=True) # comma separated string
    lat = Column(Float, nullable=True)
    lng = Column(Float, nullable=True)
    availability = Column(String, nullable=True)

    requests = relationship("Request", back_populates="creator")
    tasks = relationship("Task", back_populates="volunteer")
    ratings_received = relationship("Rating", foreign_keys="[Rating.volunteer_id]", back_populates="volunteer")
    ratings_given = relationship("Rating", foreign_keys="[Rating.rater_id]", back_populates="rater")

    @property
    def average_rating(self):
        if not self.ratings_received:
            return 0.0
        return round(sum(r.score for r in self.ratings_received) / len(self.ratings_received), 1)

    @property
    def rating_count(self):
        return len(self.ratings_received)

class Request(Base):
    __tablename__ = "requests"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(Text)
    category = Column(String) # Food, Medical, Education, Emergency
    lat = Column(Float)
    lng = Column(Float)
    urgency = Column(Enum(UrgencyEnum), default=UrgencyEnum.medium)
    status = Column(Enum(RequestStatusEnum), default=RequestStatusEnum.pending)
    creator_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    creator = relationship("User", back_populates="requests")
    tasks = relationship("Task", back_populates="request")

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    request_id = Column(Integer, ForeignKey("requests.id"))
    volunteer_id = Column(Integer, ForeignKey("users.id"))
    status = Column(Enum(TaskStatusEnum), default=TaskStatusEnum.assigned)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    request = relationship("Request", back_populates="tasks")
    volunteer = relationship("User", back_populates="tasks")

class Rating(Base):
    __tablename__ = "ratings"

    id = Column(Integer, primary_key=True, index=True)
    request_id = Column(Integer, ForeignKey("requests.id"))
    volunteer_id = Column(Integer, ForeignKey("users.id"))
    rater_id = Column(Integer, ForeignKey("users.id"))
    score = Column(Integer) # 1-5
    review = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    request = relationship("Request")
    volunteer = relationship("User", foreign_keys=[volunteer_id], back_populates="ratings_received")
    rater = relationship("User", foreign_keys=[rater_id], back_populates="ratings_given")
