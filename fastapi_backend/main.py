from contextlib import asynccontextmanager
from datetime import datetime, timezone
import math
import re
import secrets
from typing import Any, Dict

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from auth import create_token, hash_password, verify_password, verify_token
from database import close_database, ensure_indexes, get_database
from models import (
    CreateOutpassRequest,
    HolidayDeclarationRequest,
    LoginRequest,
    PasswordUpdateRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def normalize_reg_no(raw: str) -> str:
    return re.sub(r"[^A-Z0-9_-]", "", (raw or "").strip().upper())


def academic_year() -> str:
    now = datetime.now(timezone.utc)
    if now.month >= 6:
        return f"{now.year}-{now.year + 1}"
    return f"{now.year - 1}-{now.year}"


def public_student(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        k: v
        for k, v in doc.items()
        if k not in ("_id", "passwordHash", "passwordSalt")
    }


def strip_mongo_id(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {k: v for k, v in doc.items() if k != "_id"}


def parse_iso(value: str) -> datetime:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid date/time format.",
        ) from exc


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_indexes()
    yield
    await close_database()


app = FastAPI(
    title="MIT Student Outpass API (FastAPI + MongoDB)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def get_current_student(
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization[7:].strip()
    claims = verify_token(token)
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired session token.")
    db = get_database()
    student = await db.students.find_one({"id": claims["sub"]})
    if not student:
        raise HTTPException(status_code=401, detail="Student account not found.")
    return student


@app.get("/api/health")
async def health():
    return {"ok": True, "service": "mit-student-outpass-fastapi", "timestamp": now_iso()}


@app.post("/api/student/auth/register", status_code=201)
async def register(payload: RegisterRequest):
    db = get_database()
    clean_reg = normalize_reg_no(payload.registerNumber)
    if len(clean_reg) < 4:
        raise HTTPException(status_code=400, detail="Enter a valid Register Number.")

    clean_email = str(payload.email).strip().lower()
    existing = await db.students.find_one(
        {"$or": [{"registerNumber": clean_reg}, {"email": clean_email}]}
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f'An account with Register Number "{clean_reg}" or email already exists.',
        )

    salt, pw_hash = hash_password(payload.password)
    timestamp = now_iso()
    doc = {
        "id": f"STU_{clean_reg}",
        "registerNumber": clean_reg,
        "name": payload.name.strip(),
        "email": clean_email,
        "phone": payload.phone.strip(),
        "hostelBlock": payload.hostelBlock.strip(),
        "roomNumber": payload.roomNumber.strip(),
        "branch": payload.branch.strip(),
        "year": payload.year.strip(),
        "parentPhone": payload.parentPhone.strip(),
        "guardianName": payload.guardianName.strip() if payload.guardianName else None,
        "passwordSalt": salt,
        "passwordHash": pw_hash,
        "createdAt": timestamp,
        "updatedAt": timestamp,
    }
    await db.students.insert_one(doc)
    pub = public_student(doc)
    return {"student": pub, "token": create_token(pub["id"], pub["registerNumber"])}


@app.post("/api/student/auth/login")
async def login(payload: LoginRequest):
    db = get_database()
    reg = normalize_reg_no(payload.identifier)
    email = payload.identifier.strip().lower()
    student = await db.students.find_one(
        {"$or": [{"registerNumber": reg}, {"email": email}]}
    )
    if not student or not verify_password(
        payload.password, student["passwordSalt"], student["passwordHash"]
    ):
        raise HTTPException(
            status_code=401, detail="Invalid Register Number / Email or password."
        )
    pub = public_student(student)
    return {"student": pub, "token": create_token(pub["id"], pub["registerNumber"])}


@app.get("/api/student/auth/me")
async def get_me(student: Dict[str, Any] = Depends(get_current_student)):
    return {"student": public_student(student)}


@app.put("/api/student/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    student: Dict[str, Any] = Depends(get_current_student),
):
    db = get_database()
    updates = {
        k: v.strip()
        for k, v in payload.model_dump(exclude_none=True).items()
        if isinstance(v, str)
    }
    updates["updatedAt"] = now_iso()
    await db.students.update_one({"id": student["id"]}, {"$set": updates})
    refreshed = await db.students.find_one({"id": student["id"]})
    return {"student": public_student(refreshed)}


@app.put("/api/student/profile/password")
async def update_password(
    payload: PasswordUpdateRequest,
    student: Dict[str, Any] = Depends(get_current_student),
):
    if not verify_password(
        payload.currentPassword, student["passwordSalt"], student["passwordHash"]
    ):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    salt, pw_hash = hash_password(payload.newPassword)
    db = get_database()
    await db.students.update_one(
        {"id": student["id"]},
        {"$set": {"passwordSalt": salt, "passwordHash": pw_hash, "updatedAt": now_iso()}},
    )
    return {"ok": True, "message": "Password updated successfully."}


@app.get("/api/student/outpasses")
async def list_outpasses(student: Dict[str, Any] = Depends(get_current_student)):
    db = get_database()
    cursor = db.outpasses.find({"studentId": student["id"]}).sort("createdAt", -1)
    docs = [strip_mongo_id(doc) async for doc in cursor]
    return {"outpasses": docs, "count": len(docs)}


@app.get("/api/student/outpasses/{outpass_id}")
async def get_outpass(
    outpass_id: str,
    student: Dict[str, Any] = Depends(get_current_student),
):
    db = get_database()
    doc = await db.outpasses.find_one({"studentId": student["id"], "outpassId": outpass_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Outpass not found.")
    return {"outpass": strip_mongo_id(doc)}


@app.post("/api/student/outpasses", status_code=201)
async def create_outpass(
    payload: CreateOutpassRequest,
    student: Dict[str, Any] = Depends(get_current_student),
):
    dep_dt = parse_iso(payload.departureDateTime)
    ret_dt = parse_iso(payload.returnDateTime)
    if ret_dt <= dep_dt:
        raise HTTPException(
            status_code=400,
            detail="Return date and time must be later than departure.",
        )

    combined = f"{payload.destination} {payload.purpose} {payload.visitAddress}"
    if payload.isMedicalLeave:
        category = "MEDICAL"
    elif payload.category:
        category = payload.category
    elif re.search(r"native|home|parents|family|village|hometown", combined, re.I):
        category = "NATIVE"
    else:
        category = "GENERAL"

    proposed_days = max(1, min(30, math.ceil((ret_dt - dep_dt).total_seconds() / 86400)))
    year = datetime.now(timezone.utc).year
    outpass_id = f"OP-{year}-{secrets.randbelow(9000) + 1000}"
    timestamp = now_iso()

    doc = {
        "outpassId": outpass_id,
        "studentId": student["id"],
        "studentRegNo": student["registerNumber"],
        "studentName": student["name"],
        "hostelBlock": student["hostelBlock"],
        "roomNumber": student["roomNumber"],
        "branch": student["branch"],
        "year": student["year"],
        "studentPhone": student["phone"],
        "parentPhone": (payload.parentPhone or student["parentPhone"]).strip(),
        "destination": payload.destination.strip(),
        "visitAddress": payload.visitAddress.strip(),
        "purpose": payload.purpose.strip(),
        "category": category,
        "isMedicalLeave": payload.isMedicalLeave,
        "isNativePlace": category == "NATIVE",
        "diseaseType": payload.diseaseType if payload.isMedicalLeave else None,
        "medicalDetails": (
            payload.medicalDetails.model_dump()
            if payload.isMedicalLeave and payload.medicalDetails
            else None
        ),
        "proposedDays": proposed_days,
        "departureDateTime": dep_dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "returnDateTime": ret_dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "status": "PENDING_RC",
        "verificationToken": f"TOKEN-{secrets.token_hex(4).upper()}",
        "academicYear": academic_year(),
        "createdAt": timestamp,
        "updatedAt": timestamp,
    }
    db = get_database()
    await db.outpasses.insert_one(doc)
    return {"outpass": strip_mongo_id(doc)}


@app.patch("/api/student/outpasses/{outpass_id}/cancel")
async def cancel_outpass(
    outpass_id: str,
    student: Dict[str, Any] = Depends(get_current_student),
):
    db = get_database()
    doc = await db.outpasses.find_one({"studentId": student["id"], "outpassId": outpass_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Outpass not found.")
    if doc["status"] not in ("PENDING_RC", "APPROVED"):
        raise HTTPException(
            status_code=400,
            detail="Only pending or unused approved outpasses can be cancelled.",
        )
    await db.outpasses.update_one(
        {"studentId": student["id"], "outpassId": outpass_id},
        {"$set": {"status": "CANCELLED", "updatedAt": now_iso()}},
    )
    updated = await db.outpasses.find_one({"studentId": student["id"], "outpassId": outpass_id})
    return {"outpass": strip_mongo_id(updated)}


@app.get("/api/student/holiday/periods")
async def list_holiday_periods():
    db = get_database()
    cursor = db.holiday_periods.find({}).sort("startDate", -1)
    periods = [strip_mongo_id(doc) async for doc in cursor]
    return {"periods": periods}


@app.get("/api/student/holiday/declarations")
async def list_declarations(student: Dict[str, Any] = Depends(get_current_student)):
    db = get_database()
    cursor = db.holiday_declarations.find({"studentId": student["id"]})
    declarations = [strip_mongo_id(doc) async for doc in cursor]
    return {"declarations": declarations}


@app.put("/api/student/holiday/declarations/{period_id}")
async def upsert_declaration(
    period_id: str,
    payload: HolidayDeclarationRequest,
    student: Dict[str, Any] = Depends(get_current_student),
):
    db = get_database()
    period = await db.holiday_periods.find_one({"id": period_id})
    if not period:
        raise HTTPException(status_code=404, detail="Holiday period not found.")

    deadline = parse_iso(period["submissionDeadline"])
    if datetime.now(timezone.utc) > deadline:
        raise HTTPException(
            status_code=400,
            detail="The submission window for this holiday period is closed.",
        )

    dates = sorted(set(payload.presenceDates)) if payload.stayingInHostel else []
    if payload.stayingInHostel and not dates:
        raise HTTPException(
            status_code=400, detail="Select at least one date when staying in the hostel."
        )

    dec_id = f"DEC_{period_id}_{student['registerNumber']}"
    existing = await db.holiday_declarations.find_one({"id": dec_id})
    timestamp = now_iso()

    meals_map = {}
    if payload.stayingInHostel:
        for d in dates:
            plan = payload.mealsByDate.get(d)
            meals_map[d] = (
                plan.model_dump()
                if plan
                else {"breakfast": True, "lunch": True, "dinner": True}
            )

    doc = {
        "id": dec_id,
        "studentId": student["id"],
        "studentRegNo": student["registerNumber"],
        "studentName": student["name"],
        "hostelBlock": student["hostelBlock"],
        "roomNumber": student["roomNumber"],
        "periodId": period_id,
        "stayingInHostel": payload.stayingInHostel,
        "presenceDates": dates,
        "mealsByDate": meals_map,
        "operationalNotes": payload.operationalNotes.strip()[:300],
        "submittedAt": existing["submittedAt"] if existing else timestamp,
        "updatedAt": timestamp,
        "academicYear": period["academicYear"],
    }
    await db.holiday_declarations.replace_one({"id": dec_id}, doc, upsert=True)
    return {"declaration": doc, "isUpdate": existing is not None}
