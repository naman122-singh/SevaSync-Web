from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from . import models
from .database import engine
from .routers import auth, requests, users, admin

# Create database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="SevaSync API", description="Backend API for SevaSync Volunteer Platform")

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(requests.router)
app.include_router(users.router)
app.include_router(admin.router)

@app.get("/api")
def read_root():
    return {"message": "Welcome to SevaSync API"}

from fastapi.staticfiles import StaticFiles
import os

frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend")
app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")
