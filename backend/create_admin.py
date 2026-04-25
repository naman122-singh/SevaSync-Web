import argparse
from app.database import SessionLocal
from app.models import User, RoleEnum
from app.auth import get_password_hash

def create_admin(email, password, name):
    db = SessionLocal()
    
    # Check if user exists
    user = db.query(User).filter(User.email == email).first()
    if user:
        if user.role != RoleEnum.admin:
            user.role = RoleEnum.admin
            user.password_hash = get_password_hash(password)
            db.commit()
            print(f"User {email} already existed. Updated role to Admin and updated password.")
        else:
            print(f"Admin {email} already exists.")
        db.close()
        return

    # Create new admin
    hashed_pw = get_password_hash(password)
    new_admin = User(
        name=name,
        email=email,
        password_hash=hashed_pw,
        role=RoleEnum.admin
    )
    db.add(new_admin)
    db.commit()
    print(f"Successfully created admin account for {email}")
    db.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create an admin user for SevaSync")
    parser.add_argument("--email", required=True, help="Admin email")
    parser.add_argument("--password", required=True, help="Admin password")
    parser.add_argument("--name", default="System Admin", help="Admin name")
    
    args = parser.parse_args()
    create_admin(args.email, args.password, args.name)
