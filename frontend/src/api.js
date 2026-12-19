import axios from "axios";

const API = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "http://127.0.0.1:8001",

  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT token to protected requests
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Patient Login
export const loginPatient = async (email, password) => {
  const response = await API.post("/login", {
    email,
    password,
  });

  localStorage.setItem(
    "access_token",
    response.data.access_token
  );

  return response.data;
};

// Get Patient Profile
export const getPatientProfile = async () => {
  const response = await API.get("/patient/profile");
  return response.data;
};

// Get Patient Reports
export const getPatientReports = async () => {
  const response = await API.get("/reports/my-reports");
  return response.data;
};

// Analyze Medical Report
export const analyzeReport = async (reportId) => {
  const response = await API.get(`/reports/analyze/${reportId}`);
  return response.data;
};

export default API;
// Upload Medical Report
export const uploadMedicalReport = async (file, reportType) => {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("report_type", reportType);

  const response = await API.post("/reports/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};
export const sendChatMessage = async (question, reportId, language) => {
  const response = await API.post("/assistant/chat", {
    question: question,
    report_id: reportId || null,
    language: language,
  });

  return response.data;
};
export const compareMedicalReports = async (
  previousReportId,
  latestReportId
) => {
  const response = await API.get(
    `/reports/compare/${previousReportId}/${latestReportId}`
  );

  return response.data;
};
export const deleteMedicalReport = async (reportId) => {
  const response = await API.delete(`/reports/delete/${reportId}`);
  return response.data;
};

// ==========================================
// DOCTOR REQUEST REVIEW (DRR) APIs
// ==========================================

// Patient: Submit Doctor Review Request
export const submitDoctorReviewRequest = async (
  reportId,
  doctorId = null,
  requestMessage = ""
) => {
  const response = await API.post("/doctor-review/request", {
    report_id: reportId,
    doctor_id: doctorId,
    request_message: requestMessage,
  });

  return response.data;
};

// Patient: View Doctor Feedback
export const getDoctorFeedback = async (requestId) => {
  const response = await API.get(
    `/doctor-review/feedback/${requestId}`
  );

  return response.data;
};
// Doctor Login
export const loginDoctor = async (email, password) => {
  const response = await API.post("/doctor/login", {
    email,
    password,
  });

  localStorage.setItem(
    "access_token",
    response.data.access_token
  );

  localStorage.setItem(
    "doctor",
    JSON.stringify(response.data.doctor)
  );

  return response.data;
};

// Doctor: Get Patient Review Requests
export const getDoctorReviewRequests = async () => {
  const response = await API.get("/doctor-review/requests");
  return response.data;
};

// Doctor: Submit Feedback
export const submitDoctorFeedback = async (requestId, feedback) => {
  const response = await API.post("/doctor-review/feedback", {
    request_id: requestId,
    feedback: feedback,
  });

  return response.data;
};
// ==========================================
// PATIENT REMINDERS APIs
// ==========================================

// Create Reminder
export const createReminder = async (reminderData) => {
  const response = await API.post("/reminders/create", reminderData);
  return response.data;
};

// Get Patient Reminders
export const getReminders = async () => {
  const response = await API.get("/reminders");
  return response.data;
};

// Mark Reminder as Completed
export const completeReminder = async (reminderId) => {
  const response = await API.patch(
    `/reminders/${reminderId}/complete`
  );
  return response.data;
};

// Delete Reminder
export const deleteReminder = async (reminderId) => {
  const response = await API.delete(`/reminders/${reminderId}`);
  return response.data;
};
