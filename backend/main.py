import re
import os
import bcrypt
import mysql.connector

from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv

from fastapi import (
    FastAPI,
    HTTPException,
    Depends,
    UploadFile,
    File,
    Form
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from pydantic import BaseModel, EmailStr, Field
from jose import jwt, JWTError

from ai_assistant import ask_health_assistant
from report_analysis import analyze_report_text
from ocr import extract_text_from_pdf


# ==========================================
# LOAD ENVIRONMENT VARIABLES
# ==========================================

load_dotenv()


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="AI Health Vault",
    description="AI-Powered Smart Healthcare Management System",
    version="1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# JWT CONFIGURATION
# ==========================================

SECRET_KEY = os.getenv("SECRET_KEY")

if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is missing in .env file")

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

security = HTTPBearer()


# ==========================================
# DATABASE CONNECTION
# ==========================================

def get_connection():

    try:
        connection = mysql.connector.connect(
            host=os.getenv("DB_HOST"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
            database=os.getenv("DB_NAME"),
            port=int(os.getenv("DB_PORT", "3306"))
        )

        return connection

    except mysql.connector.Error as error:
        print("Database Connection Error:", error)
        return None


# ==========================================
# PYDANTIC MODELS
# ==========================================

class PatientRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    phone: str | None = None
    gender: str | None = None


class PatientLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class DoctorRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    specialization: str
    phone: str | None = None


class DoctorLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    report_id: int | None = None
    language: str = "English"


# ==========================================
# PATIENT JWT TOKEN
# ==========================================

def create_access_token(patient_id: int):
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(patient_id),
        "exp": expire
    }

    token = jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return token


def create_doctor_access_token(doctor_id: int):
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(doctor_id),
        "role": "doctor",
        "exp": expire
    }

    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


# ==========================================
# VERIFY PATIENT TOKEN
# ==========================================

def get_current_patient(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):

    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        patient_id = payload.get("sub")

        if patient_id is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid access token"
            )

        return int(patient_id)

    except (JWTError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )


# ==========================================
# VERIFY DOCTOR TOKEN
# ==========================================

def get_current_doctor(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        doctor_id = payload.get("sub")
        role = payload.get("role")

        if doctor_id is None or role != "doctor":
            raise HTTPException(
                status_code=401,
                detail="Invalid doctor authentication"
            )

        return int(doctor_id)

    except (JWTError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired doctor token"
        )


# ==========================================
# HOME API
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Welcome to AI Health Vault!",
        "status": "Backend is running successfully"
    }


# ==========================================
# HEALTH CHECK API
# ==========================================

@app.get("/health")
def health_check():

    return {
        "status": "Healthy",
        "application": "AI Health Vault"
    }


# ==========================================
# PATIENT REGISTRATION API
# ==========================================

@app.post("/register")
def register_patient(patient: PatientRegister):

    if len(patient.password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=400,
            detail="Password must not exceed 72 UTF-8 bytes"
        )

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor()

    try:

        cursor.execute(
            "SELECT patient_id FROM patients WHERE email = %s",
            (patient.email,)
        )

        existing_patient = cursor.fetchone()

        if existing_patient:
            raise HTTPException(
                status_code=400,
                detail="Email already registered"
            )

        hashed_password = bcrypt.hashpw(
            patient.password.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        query = """
            INSERT INTO patients
            (full_name, email, password_hash, phone, gender)
            VALUES (%s, %s, %s, %s, %s)
        """

        values = (
            patient.full_name,
            patient.email,
            hashed_password,
            patient.phone,
            patient.gender
        )

        cursor.execute(query, values)

        connection.commit()

        return {
            "message": "Patient registered successfully!",
            "patient_id": cursor.lastrowid,
            "full_name": patient.full_name,
            "email": patient.email
        }

    except HTTPException:
        connection.rollback()
        raise

    except mysql.connector.Error:
        connection.rollback()

        raise HTTPException(
            status_code=500,
            detail="Registration failed"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# PATIENT LOGIN API
# ==========================================

@app.post("/login")
def login_patient(patient: PatientLogin):

    if len(patient.password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT patient_id, full_name, email, password_hash
            FROM patients
            WHERE email = %s
            """,
            (patient.email,)
        )

        user = cursor.fetchone()

        if not user:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        password_valid = bcrypt.checkpw(
            patient.password.encode("utf-8"),
            user["password_hash"].encode("utf-8")
        )

        if not password_valid:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        access_token = create_access_token(
            user["patient_id"]
        )

        return {
            "message": "Login successful!",
            "access_token": access_token,
            "token_type": "bearer",
            "patient": {
                "patient_id": user["patient_id"],
                "full_name": user["full_name"],
                "email": user["email"]
            }
        }

    finally:
        cursor.close()
        connection.close()


# ==========================================
# DOCTOR REGISTRATION API
# ==========================================

@app.post("/doctor/register")
def register_doctor(doctor: DoctorRegister):

    if len(doctor.password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=400,
            detail="Password must not exceed 72 UTF-8 bytes"
        )

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor()

    try:

        cursor.execute(
            "SELECT doctor_id FROM doctors WHERE email = %s",
            (doctor.email,)
        )

        existing_doctor = cursor.fetchone()

        if existing_doctor:
            raise HTTPException(
                status_code=400,
                detail="Doctor email already registered"
            )

        hashed_password = bcrypt.hashpw(
            doctor.password.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        cursor.execute(
            """
            INSERT INTO doctors
            (full_name, email, password_hash, specialization, phone)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                doctor.full_name,
                doctor.email,
                hashed_password,
                doctor.specialization,
                doctor.phone
            )
        )

        connection.commit()

        return {
            "message": "Doctor registered successfully!",
            "doctor_id": cursor.lastrowid
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()

        print("Doctor Registration Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Doctor registration failed"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# DOCTOR LOGIN API
# ==========================================

@app.post("/doctor/login")
def login_doctor(doctor: DoctorLogin):

    if len(doctor.password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT doctor_id, full_name, email,
                   password_hash, specialization
            FROM doctors
            WHERE email = %s
            """,
            (doctor.email,)
        )

        doctor_data = cursor.fetchone()

        if not doctor_data:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        password_valid = bcrypt.checkpw(
            doctor.password.encode("utf-8"),
            doctor_data["password_hash"].encode("utf-8")
        )

        if not password_valid:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        access_token = create_doctor_access_token(
            doctor_data["doctor_id"]
        )

        return {
            "message": "Doctor login successful!",
            "access_token": access_token,
            "token_type": "bearer",
            "doctor": {
                "doctor_id": doctor_data["doctor_id"],
                "full_name": doctor_data["full_name"],
                "email": doctor_data["email"],
                "specialization": doctor_data["specialization"]
            }
        }

    except HTTPException:
        raise

    except Exception as error:

        print("Doctor Login Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Doctor login failed"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# PROTECTED PATIENT PROFILE API
# ==========================================

@app.get("/patient/profile")
def get_patient_profile(
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT patient_id, full_name, email,
                   phone, gender, created_at
            FROM patients
            WHERE patient_id = %s
            """,
            (patient_id,)
        )

        patient = cursor.fetchone()

        if not patient:
            raise HTTPException(
                status_code=404,
                detail="Patient not found"
            )

        return {
            "message": "Patient profile fetched successfully!",
            "patient": patient
        }

    finally:
        cursor.close()
        connection.close()


# ==========================================
# MEDICAL REPORT UPLOAD API
# ==========================================

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@app.post("/reports/upload")
async def upload_medical_report(
    file: UploadFile = File(...),
    report_type: str = Form(default="General"),
    patient_id: int = Depends(get_current_patient)
):

    allowed_extensions = [".pdf", ".jpg", ".jpeg", ".png"]

    file_extension = Path(file.filename or "").suffix.lower()

    if file_extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed"
        )

    file_content = await file.read()

    if len(file_content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="File size must not exceed 10 MB"
        )

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    unique_filename = str(uuid4()) + file_extension

    file_location = UPLOAD_DIR / unique_filename

    file_location.write_bytes(file_content)

    if file_extension == ".pdf":
        extracted_text = extract_text_from_pdf(str(file_location))
    else:
        extracted_text = "Text extraction for image files will be added later."

    connection = get_connection()

    if connection is None:
        file_location.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor()

    try:

        query = """
            INSERT INTO medical_reports
            (patient_id, report_name, report_type, file_path)
            VALUES (%s, %s, %s, %s)
        """

        values = (
            patient_id,
            file.filename,
            report_type,
            str(file_location)
        )

        cursor.execute(query, values)

        connection.commit()

        return {
            "message": "Medical report uploaded successfully!",
            "report_id": cursor.lastrowid,
            "patient_id": patient_id,
            "report_name": file.filename,
            "report_type": report_type,
            "extracted_text": extracted_text
        }

    except mysql.connector.Error:

        connection.rollback()
        file_location.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Failed to save report information"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# MEDICAL REPORT ANALYSIS API
# ==========================================

@app.get("/reports/analyze/{report_id}")
def analyze_medical_report(
    report_id: int,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT report_name, report_type, file_path
            FROM medical_reports
            WHERE report_id = %s AND patient_id = %s
            """,
            (report_id, patient_id)
        )

        report = cursor.fetchone()

        if not report:
            raise HTTPException(
                status_code=404,
                detail="Report not found"
            )

        extracted_text = extract_text_from_pdf(
            report["file_path"]
        )

        if not extracted_text or extracted_text.startswith(
            ("File not found!", "PDF extraction failed:", "No readable text")
        ):
            raise HTTPException(
                status_code=400,
                detail="Could not extract readable report text"
            )

        analysis = analyze_report_text(extracted_text)

        return {
            "message": "Report analysis completed successfully!",
            "report_name": report["report_name"],
            "report_type": report["report_type"],
            "analysis": analysis
        }

    finally:
        cursor.close()
        connection.close()


# ==========================================
# GET PATIENT REPORTS API
# ==========================================

@app.get("/reports/my-reports")
def get_my_reports(
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT report_id, report_name, report_type, upload_date
            FROM medical_reports
            WHERE patient_id = %s
            ORDER BY upload_date DESC
            """,
            (patient_id,)
        )

        reports = cursor.fetchall()

        return {
            "message": "Patient reports retrieved successfully!",
            "patient_id": patient_id,
            "total_reports": len(reports),
            "reports": reports
        }

    finally:
        cursor.close()
        connection.close()
    # ==========================================
# DOCTOR REQUEST REVIEW (DRR) API
# ==========================================
# DOCTOR DASHBOARD - VIEW REVIEW REQUESTS
# ==========================================

@app.get("/doctor-review/requests")
def get_doctor_review_requests(
    doctor_id: int = Depends(get_current_doctor)
):
    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                rr.request_id,
                rr.patient_id,
                p.full_name AS patient_name,
                p.email AS patient_email,
                rr.report_id,
                mr.report_name,
                mr.report_type,
                mr.upload_date,
                rr.request_message,
                rr.status,
                rr.created_at
            FROM review_requests rr
            JOIN patients p
                ON rr.patient_id = p.patient_id
            JOIN medical_reports mr
                ON rr.report_id = mr.report_id
            WHERE rr.doctor_id = %s
            ORDER BY rr.created_at DESC
            """,
            (doctor_id,)
        )

        requests = cursor.fetchall()

        return {
            "message": "Doctor review requests retrieved successfully!",
            "doctor_id": doctor_id,
            "total_requests": len(requests),
            "requests": requests
        }

    except Exception as error:
        print("Doctor Dashboard Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve doctor review requests"
        )

    finally:
        cursor.close()
        connection.close()
# ==========================================

# ==========================================
# DOCTOR FEEDBACK API
# ==========================================

class DoctorFeedbackModel(BaseModel):
    request_id: int
    feedback: str = Field(min_length=1, max_length=5000)


@app.post("/doctor-review/feedback")
def submit_doctor_feedback(
    request: DoctorFeedbackModel,
    doctor_id: int = Depends(get_current_doctor)
):
    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:
        # Verify request belongs to this doctor
        cursor.execute(
            """
            SELECT request_id, status
            FROM review_requests
            WHERE request_id = %s AND doctor_id = %s
            """,
            (request.request_id, doctor_id)
        )

        review_request = cursor.fetchone()

        if not review_request:
            raise HTTPException(
                status_code=404,
                detail="Review request not found for this doctor"
            )

        if review_request["status"] == "Reviewed":
            raise HTTPException(
                status_code=400,
                detail="This review request has already been reviewed"
            )

        # Save doctor feedback
        cursor.execute(
            """
            INSERT INTO doctor_feedback
            (request_id, doctor_id, feedback)
            VALUES (%s, %s, %s)
            """,
            (
                request.request_id,
                doctor_id,
                request.feedback
            )
        )

        # Update review request status
        cursor.execute(
            """
            UPDATE review_requests
            SET status = 'Reviewed'
            WHERE request_id = %s AND doctor_id = %s
            """,
            (request.request_id, doctor_id)
        )

        connection.commit()

        return {
            "message": "Doctor feedback submitted successfully!",
            "request_id": request.request_id,
            "doctor_id": doctor_id,
            "status": "Reviewed"
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()

        print("Doctor Feedback Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Failed to submit doctor feedback"
        )

    finally:
        cursor.close()
        connection.close()


class ReviewRequestModel(BaseModel):
    report_id: int
    doctor_id: int | None = None
    request_message: str | None = None


@app.post("/doctor-review/request")
def create_review_request(
    request: ReviewRequestModel,
    patient_id: int = Depends(get_current_patient)
):
    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:
        # Verify that the report belongs to the logged-in patient
        cursor.execute(
            """
            SELECT report_id
            FROM medical_reports
            WHERE report_id = %s AND patient_id = %s
            """,
            (request.report_id, patient_id)
        )

        report = cursor.fetchone()

        if not report:
            raise HTTPException(
                status_code=404,
                detail="Medical report not found"
            )

        # Verify doctor if one is selected
        if request.doctor_id is not None:
            cursor.execute(
                """
                SELECT doctor_id
                FROM doctors
                WHERE doctor_id = %s
                """,
                (request.doctor_id,)
            )

            doctor = cursor.fetchone()

            if not doctor:
                raise HTTPException(
                    status_code=404,
                    detail="Doctor not found"
                )

        # Create the review request
        cursor.execute(
            """
            INSERT INTO review_requests
            (patient_id, report_id, doctor_id, request_message)
            VALUES (%s, %s, %s, %s)
            """,
            (
                patient_id,
                request.report_id,
                request.doctor_id,
                request.request_message
            )
        )

        connection.commit()

        return {
            "message": "Doctor review request submitted successfully!",
            "request_id": cursor.lastrowid,
            "patient_id": patient_id,
            "report_id": request.report_id,
            "doctor_id": request.doctor_id,
            "status": "Pending"
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:
        connection.rollback()

        print("DRR Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Failed to submit doctor review request"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# AI HEALTH ASSISTANT API
# ==========================================

@app.post("/assistant/chat")
def chat_with_health_assistant(
    request: ChatRequest,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        report_text = ""

        if request.report_id is not None:

            cursor.execute(
                """
                SELECT report_name, file_path
                FROM medical_reports
                WHERE report_id = %s AND patient_id = %s
                """,
                (request.report_id, patient_id)
            )

            report = cursor.fetchone()

            if not report:
                raise HTTPException(
                    status_code=404,
                    detail="Report not found"
                )

            report_text = extract_text_from_pdf(
                report["file_path"]
            )

            if report_text.startswith(
                ("File not found!", "PDF extraction failed:", "No readable text")
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Could not extract report text"
                )

        answer = ask_health_assistant(
            question=request.question,
            report_text=report_text,
            language=request.language
        )

        return {
            "message": "AI response generated successfully!",
            "question": request.question,
            "answer": answer,
            "report_used": request.report_id,
            "language": request.language
        }

    except HTTPException:
        raise

    except Exception as error:

        print("AI Assistant Error:", error)

        raise HTTPException(
            status_code=500,
            detail="AI assistant could not generate a response"
        )

    finally:
        cursor.close()
        connection.close()


# ==========================================
# MEDICAL REPORT COMPARISON API
# ==========================================

@app.get("/reports/compare/{previous_report_id}/{latest_report_id}")
def compare_medical_reports(
    previous_report_id: int,
    latest_report_id: int,
    patient_id: int = Depends(get_current_patient)
):

    if previous_report_id == latest_report_id:
        raise HTTPException(
            status_code=400,
            detail="Please select two different reports."
        )

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT report_id, report_name, report_type, file_path
            FROM medical_reports
            WHERE report_id IN (%s, %s)
            AND patient_id = %s
            """,
            (previous_report_id, latest_report_id, patient_id)
        )

        reports = cursor.fetchall()

        if len(reports) != 2:
            raise HTTPException(
                status_code=404,
                detail="One or both reports were not found."
            )

        report_map = {
            report["report_id"]: report
            for report in reports
        }

        previous_report = report_map[previous_report_id]
        latest_report = report_map[latest_report_id]

        previous_type = (
            previous_report["report_type"] or ""
        ).strip().lower()

        latest_type = (
            latest_report["report_type"] or ""
        ).strip().lower()

        if not previous_type or not latest_type:
            raise HTTPException(
                status_code=400,
                detail="Report category is missing."
            )

        if previous_type != latest_type:
            raise HTTPException(
                status_code=400,
                detail="Please select two reports of the same category."
            )

        report_category = previous_type.title()

        previous_text = extract_text_from_pdf(
            previous_report["file_path"]
        )

        latest_text = extract_text_from_pdf(
            latest_report["file_path"]
        )

        for extracted_text in [previous_text, latest_text]:

            if not extracted_text or extracted_text.startswith(
                (
                    "File not found!",
                    "PDF extraction failed:",
                    "No readable text"
                )
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Could not extract readable report text."
                )

        previous_analysis = analyze_report_text(previous_text)
        latest_analysis = analyze_report_text(latest_text)

        previous_parameters = {
            item["parameter"]: item
            for item in previous_analysis.get("analysis", [])
            if item.get("category", "").strip().lower()
            == report_category.lower()
        }

        latest_parameters = {
            item["parameter"]: item
            for item in latest_analysis.get("analysis", [])
            if item.get("category", "").strip().lower()
            == report_category.lower()
        }

        comparison_results = []

        for parameter in previous_parameters:

            if parameter not in latest_parameters:
                continue

            previous_item = previous_parameters[parameter]
            latest_item = latest_parameters[parameter]

            previous_match = re.search(
                r"-?\d+(?:\.\d+)?",
                str(previous_item["value"])
            )

            latest_match = re.search(
                r"-?\d+(?:\.\d+)?",
                str(latest_item["value"])
            )

            if not previous_match or not latest_match:
                continue

            previous_value = float(previous_match.group())
            latest_value = float(latest_match.group())

            difference = latest_value - previous_value

            if difference > 0:
                trend = "Increased"
            elif difference < 0:
                trend = "Decreased"
            else:
                trend = "Unchanged"

            comparison_results.append({
                "parameter": parameter,
                "previous_value": previous_item["value"],
                "latest_value": latest_item["value"],
                "difference": round(difference, 3),
                "trend": trend,
                "previous_status": previous_item["status"],
                "latest_status": latest_item["status"]
            })

        if not comparison_results:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"No common {report_category} parameters "
                    "were found for comparison."
                )
            )

        return {
            "message": "Medical reports compared successfully!",
            "report_category": report_category,

            "previous_report": {
                "report_id": previous_report_id,
                "report_name": previous_report["report_name"]
            },

            "latest_report": {
                "report_id": latest_report_id,
                "report_name": latest_report["report_name"]
            },

            "comparison": comparison_results,

            "note": (
                "This comparison is for demonstration purposes only. "
                "Changes in laboratory values do not independently "
                "establish a medical condition. Consult a qualified doctor."
            )
        }

    finally:
        cursor.close()
        connection.close()


# ==========================================
# DELETE MEDICAL REPORT API
# ==========================================

@app.delete("/reports/delete/{report_id}")
def delete_medical_report(
    report_id: int,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT report_id, report_name, file_path
            FROM medical_reports
            WHERE report_id = %s AND patient_id = %s
            """,
            (report_id, patient_id)
        )

        report = cursor.fetchone()

        if not report:
            raise HTTPException(
                status_code=404,
                detail="Medical report not found"
            )

        cursor.execute(
            """
            DELETE FROM medical_reports
            WHERE report_id = %s AND patient_id = %s
            """,
            (report_id, patient_id)
        )

        connection.commit()

        file_path = Path(report["file_path"]).resolve()
        upload_directory = UPLOAD_DIR.resolve()

        if file_path.is_relative_to(upload_directory):
            file_path.unlink(missing_ok=True)

        return {
            "message": "Medical report deleted successfully!",
            "report_id": report_id,
            "report_name": report["report_name"]
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as error:

        connection.rollback()

        print("Report Deletion Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Could not delete medical report"
        )

    finally:
        cursor.close()
        connection.close()
# ==========================================
# PATIENT VIEW DOCTOR FEEDBACK API
# ==========================================

@app.get("/doctor-review/feedback/{request_id}")
def get_doctor_feedback(
    request_id: int,
    patient_id: int = Depends(get_current_patient)
):
    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                rr.request_id,
                rr.patient_id,
                rr.report_id,
                rr.status,
                df.feedback,
                df.reviewed_at,
                d.full_name AS doctor_name,
                d.specialization
            FROM review_requests rr
            LEFT JOIN doctor_feedback df
                ON rr.request_id = df.request_id
            LEFT JOIN doctors d
                ON df.doctor_id = d.doctor_id
            WHERE rr.request_id = %s
              AND rr.patient_id = %s
            """,
            (request_id, patient_id)
        )

        result = cursor.fetchone()

        if not result:
            raise HTTPException(
                status_code=404,
                detail="Review request not found"
            )

        if result["status"] != "Reviewed":
            return {
                "message": "Doctor has not reviewed this request yet",
                "request_id": request_id,
                "status": result["status"]
            }

        return {
            "message": "Doctor feedback retrieved successfully!",
            "request_id": result["request_id"],
            "report_id": result["report_id"],
            "status": result["status"],
            "doctor_name": result["doctor_name"],
            "specialization": result["specialization"],
            "feedback": result["feedback"],
            "reviewed_at": result["reviewed_at"]
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Get Doctor Feedback Error:", error)

        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve doctor feedback"
        )

    finally:
        cursor.close()
        connection.close()
class ReminderCreate(BaseModel):
    reminder_title: str
    reminder_type: str = "Medicine"
    reminder_notes: str = ""
    reminder_datetime: datetime
    
# ==========================================
# PATIENT REMINDERS API
# ==========================================

# CREATE REMINDER
@app.post("/reminders/create")
def create_reminder(
    reminder: ReminderCreate,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        if reminder.reminder_type not in ["Medicine", "Checkup", "General"]:
            raise HTTPException(
                status_code=400,
                detail="Invalid reminder type"
            )

        query = """
            INSERT INTO reminders
            (
                patient_id,
                reminder_title,
                reminder_type,
                reminder_notes,
                reminder_datetime
            )
            VALUES (%s, %s, %s, %s, %s)
        """

        values = (
            patient_id,
            reminder.reminder_title,
            reminder.reminder_type,
            reminder.reminder_notes,
            reminder.reminder_datetime
        )

        cursor.execute(query, values)
        connection.commit()

        return {
            "message": "Reminder created successfully!",
            "reminder_id": cursor.lastrowid
        }

    finally:
        cursor.close()
        connection.close()


# VIEW REMINDERS
@app.get("/reminders")
def get_reminders(
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT *
            FROM reminders
            WHERE patient_id = %s
            ORDER BY reminder_datetime ASC
            """,
            (patient_id,)
        )

        reminders = cursor.fetchall()

        return {
            "message": "Reminders fetched successfully!",
            "reminders": reminders
        }

    finally:
        cursor.close()
        connection.close()


# MARK REMINDER AS COMPLETED
@app.patch("/reminders/{reminder_id}/complete")
def complete_reminder(
    reminder_id: int,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor()

    try:

        cursor.execute(
            """
            UPDATE reminders
            SET status = 'Completed'
            WHERE reminder_id = %s
            AND patient_id = %s
            """,
            (reminder_id, patient_id)
        )

        connection.commit()

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Reminder not found"
            )

        return {
            "message": "Reminder marked as completed!"
        }

    finally:
        cursor.close()
        connection.close()


# DELETE REMINDER
@app.delete("/reminders/{reminder_id}")
def delete_reminder(
    reminder_id: int,
    patient_id: int = Depends(get_current_patient)
):

    connection = get_connection()

    if connection is None:
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )

    cursor = connection.cursor()

    try:

        cursor.execute(
            """
            DELETE FROM reminders
            WHERE reminder_id = %s
            AND patient_id = %s
            """,
            (reminder_id, patient_id)
        )

        connection.commit()

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Reminder not found"
            )

        return {
            "message": "Reminder deleted successfully!"
        }

    finally:
        cursor.close()
        connection.close()
