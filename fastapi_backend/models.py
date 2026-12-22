from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field

OutpassCategory = Literal["NATIVE", "GENERAL", "MEDICAL", "OFFICIAL_OD", "EMERGENCY"]
OutpassStatus = Literal[
    "PENDING_RC",
    "APPROVED",
    "REJECTED",
    "OUT_OF_CAMPUS",
    "RETURNED_TO_CAMPUS",
    "CANCELLED",
    "EXPIRED",
]


class RegisterRequest(BaseModel):
    registerNumber: str = Field(min_length=4, max_length=32)
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=8, max_length=20)
    hostelBlock: str = Field(min_length=2, max_length=60)
    roomNumber: str = Field(min_length=1, max_length=20)
    branch: str = Field(min_length=2, max_length=120)
    year: str = Field(min_length=1, max_length=10)
    parentPhone: str = Field(min_length=8, max_length=20)
    guardianName: Optional[str] = Field(default=None, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=8, max_length=20)
    hostelBlock: Optional[str] = Field(default=None, min_length=2, max_length=60)
    roomNumber: Optional[str] = Field(default=None, min_length=1, max_length=20)
    branch: Optional[str] = Field(default=None, min_length=2, max_length=120)
    year: Optional[str] = Field(default=None, min_length=1, max_length=10)
    parentPhone: Optional[str] = Field(default=None, min_length=8, max_length=20)
    guardianName: Optional[str] = Field(default=None, max_length=120)


class PasswordUpdateRequest(BaseModel):
    currentPassword: str = Field(min_length=1, max_length=128)
    newPassword: str = Field(min_length=6, max_length=128)


class MedicalDetails(BaseModel):
    diseaseType: str = Field(min_length=2, max_length=120)
    doctorName: Optional[str] = Field(default=None, max_length=120)
    hospitalClinic: Optional[str] = Field(default=None, max_length=160)
    symptoms: Optional[str] = Field(default=None, max_length=400)
    bedRestDays: Optional[int] = Field(default=None, ge=1, le=30)


class CreateOutpassRequest(BaseModel):
    destination: str = Field(min_length=2, max_length=160)
    visitAddress: str = Field(min_length=4, max_length=320)
    purpose: str = Field(min_length=4, max_length=500)
    category: Optional[OutpassCategory] = None
    isMedicalLeave: bool = False
    diseaseType: Optional[str] = Field(default=None, max_length=120)
    medicalDetails: Optional[MedicalDetails] = None
    departureDateTime: str
    returnDateTime: str
    parentPhone: Optional[str] = Field(default=None, min_length=8, max_length=20)


class MealPlan(BaseModel):
    breakfast: bool = True
    lunch: bool = True
    dinner: bool = True


class HolidayDeclarationRequest(BaseModel):
    stayingInHostel: bool
    presenceDates: List[str] = Field(default_factory=list)
    mealsByDate: Dict[str, MealPlan] = Field(default_factory=dict)
    operationalNotes: str = Field(default="", max_length=300)
