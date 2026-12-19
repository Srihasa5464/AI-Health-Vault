
import HealthTrends from "./HealthTrends";
import { useState, useEffect, useRef } from "react";
import Chatbot from "./Chatbot";
import Login from "./Login";
import DoctorDashboard from "./DoctorDashboard";

import {
  getPatientReports,
  analyzeReport,
  uploadMedicalReport,
  compareMedicalReports,
  deleteMedicalReport,
  submitDoctorReviewRequest,
  getDoctorFeedback,
  createReminder,
  getReminders,
  completeReminder,
  deleteReminder,
} from "./api";

import "./App.css";

function App() {
  // Doctor Dashboard Access
  if (window.location.search === "?doctor=1") {
    return <DoctorDashboard />;
  }

  // Patient login state
  const [patient, setPatient] = useState(() => {
    const savedPatient = localStorage.getItem("patient");
    const token = localStorage.getItem("access_token");

    if (savedPatient && token) {
      try {
        return JSON.parse(savedPatient);
      } catch {
        localStorage.removeItem("patient");
        return null;
      }
    }

    return null;
  });

  // Report states
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportError, setReportError] = useState("");

  // Analysis states
  const [analysis, setAnalysis] = useState({});
  const [analyzingId, setAnalyzingId] = useState(null);

  // Delete report states
  const [deletingId, setDeletingId] = useState(null);

  // Upload states
  const [selectedFile, setSelectedFile] = useState(null);
  const [reportType, setReportType] = useState("General");
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");

  // Medical comparison states
  const [selectedCategory, setSelectedCategory] = useState("Kidney");
  const [previousReportId, setPreviousReportId] = useState("");
  const [latestReportId, setLatestReportId] = useState("");
  const [comparison, setComparison] = useState(null);
  const [comparing, setComparing] = useState(false);
  const [comparisonError, setComparisonError] = useState("");

  // Doctor Request Review states
  const [reviewReportId, setReviewReportId] = useState("");
  const [doctorId, setDoctorId] = useState("1");
  const [reviewMessage, setReviewMessage] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewRequestMessage, setReviewRequestMessage] = useState("");
  const [reviewRequestError, setReviewRequestError] = useState("");

  // Doctor Feedback states
  const [feedbackRequestId, setFeedbackRequestId] = useState("");
  const [doctorFeedback, setDoctorFeedback] = useState(null);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

  // Reminder states
  const [reminders, setReminders] = useState([]);
  const notifiedReminders = useRef(new Set());
  const [loadingReminders, setLoadingReminders] = useState(false);
  const [reminderError, setReminderError] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");

  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderType, setReminderType] = useState("Medicine");
  const [reminderNotes, setReminderNotes] = useState("");
  const [reminderDateTime, setReminderDateTime] = useState("");

  const [creatingReminder, setCreatingReminder] = useState(false);
  const [completingReminderId, setCompletingReminderId] = useState(null);
  const [deletingReminderId, setDeletingReminderId] = useState(null);

  // Medical categories
  const reportCategories = [
    "General",
    "Thyroid",
    "Kidney",
    "Diabetes",
    "Heart",
    "Liver",
  ];

  // Login
  const handleLogin = (patientData) => {
    localStorage.setItem("patient", JSON.stringify(patientData));
    setPatient(patientData);
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("patient");
    localStorage.removeItem("access_token");

    setPatient(null);
    setReports([]);
    setAnalysis({});
    setComparison(null);
    setPreviousReportId("");
    setLatestReportId("");
    setReminders([]);
  };

  // Fetch reports
  const fetchReports = async () => {
    setLoadingReports(true);
    setReportError("");

    try {
      const data = await getPatientReports();
      setReports(data.reports || []);
    } catch (error) {
      setReportError(
        error.response?.data?.detail || "Unable to load reports."
      );
    } finally {
      setLoadingReports(false);
    }
  };

  // Fetch Patient Reminders
  const fetchReminders = async () => {
    setLoadingReminders(true);
    setReminderError("");

    try {
      const data = await getReminders();
      setReminders(data.reminders || []);
    } catch (error) {
      setReminderError(
        error.response?.data?.detail ||
          "Unable to load reminders."
      );
    } finally {
      setLoadingReminders(false);
    }
  };

  // Create New Reminder
  const handleCreateReminder = async (event) => {
    event.preventDefault();

    setReminderMessage("");
    setReminderError("");

    if (!reminderTitle || !reminderDateTime) {
      setReminderError(
        "Please enter reminder title and date/time."
      );
      return;
    }

    setCreatingReminder(true);

  try {
  const data = await createReminder({
    reminder_title: reminderTitle,
    reminder_type: reminderType,
    reminder_notes: reminderNotes,
    reminder_datetime: reminderDateTime,
  });

      setReminderMessage(
        data.message || "Reminder created successfully!"
      );

      setReminderTitle("");
      setReminderType("Medicine");
      setReminderNotes("");
      setReminderDateTime("");

      await fetchReminders();
    } catch (error) {
      setReminderError(
        error.response?.data?.detail ||
          "Unable to create reminder."
      );
    } finally {
      setCreatingReminder(false);
    }
  };

  // Mark Reminder as Completed
  const handleCompleteReminder = async (reminderId) => {
    setReminderError("");
    setReminderMessage("");

    setCompletingReminderId(reminderId);

    try {
      const data = await completeReminder(reminderId);

      setReminderMessage(
        data.message || "Reminder marked as completed!"
      );

      await fetchReminders();
    } catch (error) {
      setReminderError(
        error.response?.data?.detail ||
          "Unable to complete reminder."
      );
    } finally {
      setCompletingReminderId(null);
    }
  };

  // Delete Reminder
  const handleDeleteReminder = async (reminderId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this reminder?"
    );

    if (!confirmDelete) {
      return;
    }

    setReminderError("");
    setReminderMessage("");

    setDeletingReminderId(reminderId);

    try {
      const data = await deleteReminder(reminderId);

      setReminderMessage(
        data.message || "Reminder deleted successfully!"
      );

      await fetchReminders();
    } catch (error) {
      setReminderError(
        error.response?.data?.detail ||
          "Unable to delete reminder."
      );
    } finally {
      setDeletingReminderId(null);
    }
  };

  // Load reports and reminders after login
  useEffect(() => {
    if (patient) {
      fetchReports();
      fetchReminders();
    }
  }, [patient]);

// Automatic Browser Reminder Notifications
useEffect(() => {
  if (!patient) return;

  // Check whether browser notifications are supported
  if (!("Notification" in window)) {
    console.log("Browser notifications are not supported.");
    return;
  }

  // Only send notifications if permission is granted
  if (Notification.permission !== "granted") {
    console.log("Notification permission is not granted.");
    return;
  }

  const checkReminders = () => {
    const currentTime = new Date().getTime();

    reminders.forEach((reminder) => {
      // Ignore completed reminders
      if (reminder.status === "Completed") {
        return;
      }

      const reminderTime = new Date(
        reminder.reminder_datetime
      ).getTime();

      // Ignore invalid dates
      if (isNaN(reminderTime)) {
        return;
      }

      // Check if reminder time has arrived
      if (
        reminderTime <= currentTime &&
        !notifiedReminders.current.has(
          reminder.reminder_id
        )
      ) {
        // Prevent duplicate notifications
        notifiedReminders.current.add(
          reminder.reminder_id
        );

        const notification = new Notification(
          "⏰ AI Health Vault Reminder",
          {
            body:
              reminder.reminder_title +
              (reminder.reminder_notes
                ? "\n" + reminder.reminder_notes
                : ""),
          }
        );

        // Open/focus website when notification is clicked
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      }
    });
  };

  // Check immediately
  checkReminders();

  // Check every 10 seconds
  const intervalId = setInterval(
    checkReminders,
    10000
  );

  // Cleanup interval
  return () => {
    clearInterval(intervalId);
  };
}, [patient, reminders]);

  // Analyze report
  const handleAnalyze = async (reportId) => {
    setAnalyzingId(reportId);

    try {
      const data = await analyzeReport(reportId);

      setAnalysis((previous) => ({
        ...previous,
        [reportId]: data,
      }));
    } catch (error) {
      alert(
        error.response?.data?.detail ||
          "Unable to analyze this report."
      );
    } finally {
      setAnalyzingId(null);
    }
  };

  // Delete medical report
  const handleDeleteReport = async (reportId, reportName) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${reportName}"?\n\nThis action cannot be undone.`
    );

    if (!confirmDelete) {
      return;
    }

    setDeletingId(reportId);

    try {
      await deleteMedicalReport(reportId);

      setAnalysis((previous) => {
        const updated = { ...previous };
        delete updated[reportId];
        return updated;
      });

      if (
        String(previousReportId) === String(reportId) ||
        String(latestReportId) === String(reportId)
      ) {
        setPreviousReportId("");
        setLatestReportId("");
        setComparison(null);
        setComparisonError("");
      }

      alert("Medical report deleted successfully!");

      await fetchReports();
    } catch (error) {
      console.error("Delete Error:", error);

      alert(
        error.response?.data?.detail ||
          "Unable to delete medical report."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Upload medical report
  const handleUpload = async (event) => {
    event.preventDefault();

    setUploadMessage("");
    setUploadError("");

    if (!selectedFile) {
      setUploadError("Please select a medical report.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setUploadError(
        "Only PDF, JPG and PNG files are allowed."
      );
      return;
    }

    setUploading(true);

    try {
      await uploadMedicalReport(selectedFile, reportType);

      setUploadMessage(
        "Medical report uploaded successfully!"
      );

      setSelectedFile(null);
      event.target.reset();
      setReportType("General");

      await fetchReports();
    } catch (error) {
      setUploadError(
        error.response?.data?.detail ||
          "Unable to upload report."
      );
    } finally {
      setUploading(false);
    }
  };

  // Filter reports by category
  const categoryReports = reports.filter(
    (report) =>
      (report.report_type || "General")
        .trim()
        .toLowerCase() ===
      selectedCategory.trim().toLowerCase()
  );

  // Change medical category
  const handleCategoryChange = (event) => {
    setSelectedCategory(event.target.value);

    setPreviousReportId("");
    setLatestReportId("");
    setComparison(null);
    setComparisonError("");
  };

  // Compare medical reports
  const handleCompare = async () => {
    setComparisonError("");
    setComparison(null);

    if (!previousReportId || !latestReportId) {
      setComparisonError("Please select both reports.");
      return;
    }

    if (previousReportId === latestReportId) {
      setComparisonError(
        "Please select two different reports."
      );
      return;
    }

    setComparing(true);

    try {
      const data = await compareMedicalReports(
        previousReportId,
        latestReportId
      );

      setComparison(data);
    } catch (error) {
      setComparisonError(
        error.response?.data?.detail ||
          "Unable to compare medical reports."
      );
    } finally {
      setComparing(false);
    }
  };

  // Submit Doctor Review Request
  const handleSubmitReview = async (event) => {
    event.preventDefault();

    setReviewRequestMessage("");
    setReviewRequestError("");

    if (!reviewReportId) {
      setReviewRequestError(
        "Please select a medical report."
      );
      return;
    }

    setSubmittingReview(true);

    try {
      const data = await submitDoctorReviewRequest(
        Number(reviewReportId),
        Number(doctorId),
        reviewMessage
      );

      setReviewRequestMessage(
        `Review request submitted successfully! Request ID: ${data.request_id}`
      );

      setFeedbackRequestId(String(data.request_id));
      setReviewMessage("");
    } catch (error) {
      setReviewRequestError(
        error.response?.data?.detail ||
          "Unable to submit doctor review request."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // Fetch Doctor Feedback
  const handleGetFeedback = async () => {
    setFeedbackError("");
    setDoctorFeedback(null);

    if (!feedbackRequestId) {
      setFeedbackError(
        "Please enter your review request ID."
      );
      return;
    }

    setLoadingFeedback(true);

    try {
      const data = await getDoctorFeedback(
        Number(feedbackRequestId)
      );

      setDoctorFeedback(data);
    } catch (error) {
      setFeedbackError(
        error.response?.data?.detail ||
          "Unable to retrieve doctor feedback."
      );
    } finally {
      setLoadingFeedback(false);
    }
  };

  // Login page
  if (!patient) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="dashboard">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <h2 className="logo">🏥 Health Vault</h2>

        <nav>
          <a className="active">🏠 Dashboard</a>
          <a>📄 My Reports</a>
          <a>🤖 AI Health Assistant</a>
          <a>📊 Health History</a>
          <a>👨‍⚕️ Doctors</a>
          <a>⏰ My Reminders</a>
          <a>⚙️ Settings</a>
        </nav>

        <div className="sidebar-footer">
          <p>AI Health Vault</p>
          <small>Your health, our priority.</small>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOPBAR */}
        <header className="topbar">

          <div>
            <h2>Patient Dashboard</h2>
            <p>Welcome to your personal health space.</p>
          </div>

          <div className="profile">
            <span>👤</span>

            <div>
              <strong>
                {patient.full_name || patient.name}
              </strong>

              <small>Patient</small>
            </div>
          </div>

        </header>

        {/* WELCOME */}
        <section className="welcome">

          <div>
            <h1>
              Hello, {patient.full_name || patient.name}! 👋
            </h1>

            <p>
              Stay informed. Stay healthy. Manage your medical records easily.
            </p>
          </div>

          <span className="welcome-icon">💚</span>

        </section>

        {/* DASHBOARD CARDS */}
        <section className="cards">

          <div className="card">
            <span>📄</span>
            <h3>Total Reports</h3>
            <h1>{loadingReports ? "..." : reports.length}</h1>
            <p>Uploaded medical reports</p>
          </div>

          <div className="card">
            <span>🤖</span>
            <h3>AI Health Analysis</h3>
            <h1>{Object.keys(analysis).length}</h1>
            <p>Reports analyzed in this session</p>
          </div>

          <div className="card">
            <span>📊</span>
            <h3>Medical Categories</h3>
            <h1>{reportCategories.length}</h1>
            <p>Supported report categories</p>
          </div>

        </section>

        {/* PATIENT REMINDERS */}
        <section className="section">

          <div className="section-heading">
            <h2>⏰ My Reminders</h2>

            <button
              onClick={fetchReminders}
              disabled={loadingReminders}
            >
              {loadingReminders
                ? "Loading..."
                : "↻ Refresh Reminders"}
            </button>
          </div>

          <p>
            Manage your medicine reminders, checkups, and health activities.
          </p>

          {/* CREATE REMINDER FORM */}
          <form
            onSubmit={handleCreateReminder}
            className="upload-form"
            style={{ marginTop: "20px" }}
          >

            <div>
              <label>Reminder Title</label>

              <input
                type="text"
                value={reminderTitle}
                onChange={(event) =>
                  setReminderTitle(event.target.value)
                }
                placeholder="Example: Take Thyroid Medicine"
                required
              />
            </div>

            <div>
              <label>Reminder Type</label>

              <select
                value={reminderType}
                onChange={(event) =>
                  setReminderType(event.target.value)
                }
              >
                <option value="Medicine">💊 Medicine</option>
                <option value="Checkup">🩺 Checkup</option>
                <option value="General">📌 General</option>
              </select>
            </div>

            <div>
              <label>Date and Time</label>

              <input
                type="datetime-local"
                value={reminderDateTime}
                onChange={(event) =>
                  setReminderDateTime(event.target.value)
                }
                required
              />
            </div>

            <div>
              <label>Notes</label>

              <textarea
                value={reminderNotes}
                onChange={(event) =>
                  setReminderNotes(event.target.value)
                }
                placeholder="Additional notes..."
                rows="3"
              />
            </div>

            <button
              type="submit"
              disabled={creatingReminder}
            >
              {creatingReminder
                ? "Creating Reminder..."
                : "➕ Create Reminder"}
            </button>

          </form>

          {/* SUCCESS MESSAGE */}
          {reminderMessage && (
            <p style={{ color: "green", marginTop: "15px" }}>
              {reminderMessage}
            </p>
          )}

          {/* ERROR MESSAGE */}
          {reminderError && (
            <p style={{ color: "red", marginTop: "15px" }}>
              {reminderError}
            </p>
          )}

          {/* REMINDERS LIST */}
          <div style={{ marginTop: "25px" }}>

            <h3>📋 Scheduled Reminders</h3>

            {loadingReminders && (
              <p>Loading reminders...</p>
            )}

            {!loadingReminders &&
              reminders.length === 0 && (
                <div className="report">
                  <p>📭 No reminders available.</p>
                  <small>
                    Create your first health reminder above.
                  </small>
                </div>
              )}

            {!loadingReminders &&
              reminders.map((reminder) => (

                <div
                  className="report"
                  key={reminder.reminder_id}
                  style={{
                    marginTop: "15px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "15px",
                  }}
                >

                  <div className="report-details">

                    <h3>
                      {reminder.reminder_type === "Medicine"
                        ? "💊"
                        : reminder.reminder_type === "Checkup"
                        ? "🩺"
                        : "📌"}{" "}
                      {reminder.reminder_title}
                    </h3>

                    <p>
                      <strong>Type:</strong>{" "}
                      {reminder.reminder_type}
                    </p>

                    <p>
                      <strong>Date & Time:</strong>{" "}
                      {new Date(
                        reminder.reminder_datetime
                      ).toLocaleString()}
                    </p>

                    {reminder.reminder_notes && (
                      <p>
                        <strong>Notes:</strong>{" "}
                        {reminder.reminder_notes}
                      </p>
                    )}

                    <p>
                      <strong>Status:</strong>{" "}
                      {reminder.status === "Completed"
                        ? "✅ Completed"
                        : "⏳ Pending"}
                    </p>

                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >

                    {reminder.status !== "Completed" && (

                      <button
                        onClick={() =>
                          handleCompleteReminder(
                            reminder.reminder_id
                          )
                        }
                        disabled={
                          completingReminderId !== null ||
                          deletingReminderId !== null
                        }
                      >
                        {completingReminderId ===
                        reminder.reminder_id
                          ? "Completing..."
                          : "✅ Complete"}
                      </button>

                    )}

                    <button
                      onClick={() =>
                        handleDeleteReminder(
                          reminder.reminder_id
                        )
                      }
                      disabled={
                        deletingReminderId !== null ||
                        completingReminderId !== null
                      }
                      style={{
                        backgroundColor: "#dc3545",
                        color: "white",
                        border: "none",
                        padding: "10px 16px",
                        borderRadius: "6px",
                        cursor: "pointer",
                      }}
                    >
                      {deletingReminderId ===
                      reminder.reminder_id
                        ? "Deleting..."
                        : "🗑️ Delete"}
                    </button>

                  </div>

                </div>

              ))}

          </div>

        </section>

        {/* UPLOAD MEDICAL REPORT */}
        <section className="section">

          <div className="section-heading">
            <h2>📤 Upload Medical Report</h2>
          </div>

          <form onSubmit={handleUpload} className="upload-form">

            <div>
              <label>Choose Medical Report</label>

              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(event) =>
                  setSelectedFile(
                    event.target.files[0] || null
                  )
                }
              />
            </div>

            <div>
              <label>Select Report Type</label>

              <select
                value={reportType}
                onChange={(event) =>
                  setReportType(event.target.value)
                }
              >
                {reportCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" disabled={uploading}>
              {uploading
                ? "Uploading..."
                : "📤 Upload Report"}
            </button>

            {uploadMessage && (
              <p style={{ color: "green" }}>
                {uploadMessage}
              </p>
            )}

            {uploadError && (
              <p style={{ color: "red" }}>
                {uploadError}
              </p>
            )}

          </form>

        </section>

        {/* MY MEDICAL REPORTS */}
        <section className="section">

          <div className="section-heading">

            <h2>📄 My Medical Reports</h2>

            <button
              onClick={fetchReports}
              disabled={
                loadingReports || deletingId !== null
              }
            >
              ↻ Refresh Reports
            </button>

          </div>

          {loadingReports && (
            <p>Loading reports...</p>
          )}

          {reportError && (
            <p style={{ color: "red" }}>
              {reportError}
            </p>
          )}

          {!loadingReports && reports.length === 0 && (
            <div className="report">
              <p>No medical reports uploaded yet.</p>
            </div>
          )}

          {reports.map((report) => (

            <div className="report" key={report.report_id}>

              <div className="report-icon">📑</div>

              <div className="report-details">

                <h3>{report.report_name}</h3>

                <p>
                  Report Type: {report.report_type || "General"}
                </p>

                <small>
                  Uploaded:{" "}
                  {report.upload_date
                    ? new Date(
                        report.upload_date
                      ).toLocaleDateString()
                    : "Date unavailable"}
                </small>

                {/* ANALYZE AND DELETE BUTTONS */}
                <div
                  style={{
                    marginTop: "12px",
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >

                  <button
                    onClick={() =>
                      handleAnalyze(report.report_id)
                    }
                    disabled={
                      analyzingId !== null ||
                      deletingId !== null
                    }
                  >
                    {analyzingId === report.report_id
                      ? "Analyzing..."
                      : "🤖 Analyze Report"}
                  </button>

                  <button
                    onClick={() =>
                      handleDeleteReport(
                        report.report_id,
                        report.report_name
                      )
                    }
                    disabled={
                      deletingId !== null ||
                      analyzingId !== null
                    }
                    style={{
                      backgroundColor: "#dc3545",
                      color: "white",
                      border: "none",
                      padding: "10px 16px",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {deletingId === report.report_id
                      ? "Deleting..."
                      : "🗑️ Delete Report"}
                  </button>

                </div>

                {/* ANALYSIS RESULTS */}
                {analysis[report.report_id] && (

                  <div className="analysis-result">

                    <h3>Analysis Results</h3>

                    {analysis[report.report_id].analysis?.map(
                      (item, index) => (
                        <p key={index}>
                          <strong>{item.parameter}:</strong>{" "}
                          {item.value} —{" "}
                          <strong>{item.status}</strong>
                        </p>
                      )
                    )}

                    <p>
                      <small>
                        {analysis[report.report_id].note}
                      </small>
                    </p>

                  </div>

                )}

              </div>

              <span className="status">Uploaded</span>

            </div>

          ))}

        </section>

        {/* MEDICAL REPORT COMPARISON */}
        <section className="section">

          <div className="section-heading">
            <h2>📊 Medical Report Comparison</h2>
          </div>

          <p>
            Select a medical category and compare two reports
            to view changes in their laboratory parameters.
          </p>

          {/* CATEGORY SELECTOR */}
          <div style={{ marginTop: "20px", marginBottom: "20px" }}>

            <label>
              <strong>Select Medical Category</strong>
            </label>

            <select
              value={selectedCategory}
              onChange={handleCategoryChange}
              style={{
                width: "100%",
                padding: "12px",
                marginTop: "8px",
                borderRadius: "8px",
              }}
            >

              {reportCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}

            </select>

          </div>

          {/* AVAILABLE REPORTS */}
          {categoryReports.length < 2 ? (

            <div className="report">

              <p>
                You need at least two {selectedCategory} reports
                to compare.
              </p>

              <p>
                Currently available: {categoryReports.length}
              </p>

              <small>
                Upload another report in the same category to enable comparison.
              </small>

            </div>

          ) : (

            <div style={{ marginTop: "20px" }}>

              {/* PREVIOUS REPORT */}
              <div style={{ marginBottom: "15px" }}>

                <label>
                  <strong>Select Previous Report</strong>
                </label>

                <select
                  value={previousReportId}
                  onChange={(event) => {
                    setPreviousReportId(event.target.value);
                    setComparison(null);
                    setComparisonError("");
                  }}
                  style={{
                    width: "100%",
                    padding: "12px",
                    marginTop: "8px",
                    borderRadius: "8px",
                  }}
                >

                  <option value="">
                    Select Previous Report
                  </option>

                  {categoryReports.map((report) => (
                    <option
                      key={report.report_id}
                      value={report.report_id}
                    >
                      {report.report_name} (ID: {report.report_id})
                    </option>
                  ))}

                </select>

              </div>

              {/* LATEST REPORT */}
              <div style={{ marginBottom: "15px" }}>

                <label>
                  <strong>Select Latest Report</strong>
                </label>

                <select
                  value={latestReportId}
                  onChange={(event) => {
                    setLatestReportId(event.target.value);
                    setComparison(null);
                    setComparisonError("");
                  }}
                  style={{
                    width: "100%",
                    padding: "12px",
                    marginTop: "8px",
                    borderRadius: "8px",
                  }}
                >

                  <option value="">
                    Select Latest Report
                  </option>

                  {categoryReports.map((report) => (
                    <option
                      key={report.report_id}
                      value={report.report_id}
                    >
                      {report.report_name} (ID: {report.report_id})
                    </option>
                  ))}

                </select>

              </div>

              {/* COMPARE BUTTON */}
              <button
                onClick={handleCompare}
                disabled={comparing}
                style={{ marginTop: "10px" }}
              >
                {comparing
                  ? "Comparing Reports..."
                  : "📊 Compare Medical Reports"}
              </button>

              {comparisonError && (
                <p style={{ color: "red", marginTop: "15px" }}>
                  {comparisonError}
                </p>
              )}

            </div>

          )}

          {/* COMPARISON RESULTS */}
          {comparison && (

            <div style={{ marginTop: "25px" }}>

              <h3>
                📊 {comparison.report_category || selectedCategory}
                {" "}Comparison Results
              </h3>

              <p>
                Previous Report:{" "}
                <strong>
                  {comparison.previous_report?.report_name}
                </strong>
              </p>

              <p>
                Latest Report:{" "}
                <strong>
                  {comparison.latest_report?.report_name}
                </strong>
              </p>

              {comparison.comparison?.length > 0 ? (

                <div style={{ overflowX: "auto", marginTop: "20px" }}>

                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                    }}
                  >

                    <thead>
                      <tr style={{ background: "#e8f4f5" }}>
                        <th style={{ padding: "12px" }}>Parameter</th>
                        <th style={{ padding: "12px" }}>Previous Value</th>
                        <th style={{ padding: "12px" }}>Latest Value</th>
                        <th style={{ padding: "12px" }}>Difference</th>
                        <th style={{ padding: "12px" }}>Trend</th>
                        <th style={{ padding: "12px" }}>Previous Status</th>
                        <th style={{ padding: "12px" }}>Latest Status</th>
                      </tr>
                    </thead>

                    <tbody>

                      {comparison.comparison.map((item, index) => (

                        <tr
                          key={index}
                          style={{ borderBottom: "1px solid #ddd" }}
                        >

                          <td style={{ padding: "12px" }}>
                            <strong>{item.parameter}</strong>
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.previous_value}
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.latest_value}
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.difference > 0 ? "+" : ""}
                            {item.difference}
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.trend === "Increased"
                              ? "↗ Increased"
                              : item.trend === "Decreased"
                              ? "↘ Decreased"
                              : "→ Unchanged"}
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.previous_status}
                          </td>

                          <td style={{ padding: "12px" }}>
                            {item.latest_status}
                          </td>

                        </tr>

                      ))}

                    </tbody>

                  </table>

                </div>

              ) : (

                <p>
                  No matching parameters were found in these reports.
                </p>

              )}

              <div
                style={{
                  background: "#fff8e7",
                  padding: "15px",
                  borderRadius: "8px",
                  marginTop: "20px",
                }}
              >

                <strong>Important Medical Note</strong>

                <p>
                  Changes in laboratory values alone do not establish
                  a medical condition. Please consult a qualified doctor
                  for interpretation.
                </p>

                <small>{comparison.note}</small>

              </div>

            </div>

          )}

        </section>

        {/* DOCTOR REQUEST REVIEW */}
        <section className="section">

          <div className="section-heading">
            <h2>👨‍⚕️ Doctor Request Review</h2>
          </div>

          <p>
            Request a doctor to review your medical report and receive
            professional feedback.
          </p>

          {/* SUBMIT REVIEW REQUEST */}
          <form
            onSubmit={handleSubmitReview}
            className="upload-form"
          >

            <div>
              <label>Select Medical Report</label>

              <select
                value={reviewReportId}
                onChange={(event) =>
                  setReviewReportId(event.target.value)
                }
                required
              >
                <option value="">Select Report</option>

                {reports.map((report) => (
                  <option
                    key={report.report_id}
                    value={report.report_id}
                  >
                    {report.report_name} (ID: {report.report_id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Select Doctor</label>

              <select
                value={doctorId}
                onChange={(event) =>
                  setDoctorId(event.target.value)
                }
                required
              >
                <option value="1">
                  Dr. JK Sharma - General Physician
                </option>
              </select>
            </div>

            <div>
              <label>Message to Doctor</label>

              <textarea
                value={reviewMessage}
                onChange={(event) =>
                  setReviewMessage(event.target.value)
                }
                placeholder="Write a message for the doctor (optional)"
                rows="3"
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: "8px",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
            >
              {submittingReview
                ? "Submitting Request..."
                : "📨 Request Doctor Review"}
            </button>

            {reviewRequestMessage && (
              <p style={{ color: "green" }}>
                {reviewRequestMessage}
              </p>
            )}

            {reviewRequestError && (
              <p style={{ color: "red" }}>
                {reviewRequestError}
              </p>
            )}

          </form>

          <hr style={{ margin: "25px 0" }} />

          {/* VIEW DOCTOR FEEDBACK */}
          <div>

            <h3>📩 View Doctor Feedback</h3>

            <label>Review Request ID</label>

            <input
              type="number"
              value={feedbackRequestId}
              onChange={(event) =>
                setFeedbackRequestId(event.target.value)
              }
              placeholder="Enter Request ID"
              style={{
                width: "100%",
                padding: "12px",
                marginTop: "8px",
                marginBottom: "12px",
                borderRadius: "8px",
              }}
            />

            <button
              onClick={handleGetFeedback}
              disabled={loadingFeedback}
            >
              {loadingFeedback
                ? "Loading Feedback..."
                : "🔍 Get Doctor Feedback"}
            </button>

            {feedbackError && (
              <p style={{ color: "red", marginTop: "15px" }}>
                {feedbackError}
              </p>
            )}

            {doctorFeedback && (

              <div
                style={{
                  background: "#e8f4f5",
                  padding: "20px",
                  borderRadius: "10px",
                  marginTop: "20px",
                }}
              >

                <h3>Doctor Review Result</h3>

                <p>
                  <strong>Status:</strong>{" "}
                  {doctorFeedback.status}
                </p>

                {doctorFeedback.doctor_name && (
                  <p>
                    <strong>Doctor:</strong>{" "}
                    {doctorFeedback.doctor_name}
                  </p>
                )}

                {doctorFeedback.specialization && (
                  <p>
                    <strong>Specialization:</strong>{" "}
                    {doctorFeedback.specialization}
                  </p>
                )}

                {doctorFeedback.feedback && (
                  <p>
                    <strong>Feedback:</strong>{" "}
                    {doctorFeedback.feedback}
                  </p>
                )}

                {doctorFeedback.reviewed_at && (
                  <p>
                    <strong>Reviewed At:</strong>{" "}
                    {new Date(
                      doctorFeedback.reviewed_at
                    ).toLocaleString()}
                  </p>
                )}

                <small>
                  Doctor feedback is for informational purposes.
                  Consult your physician for medical decisions.
                </small>

              </div>

            )}

          </div>

        </section>

        {/* HEALTH TREND DASHBOARD */}
        <HealthTrends reports={reports} />

        {/* AI HEALTH ASSISTANT */}
        <section className="ai-section">
          <Chatbot reports={reports} />
        </section>

        {/* LOGOUT */}
        <button
          onClick={handleLogout}
          style={{ marginTop: "20px" }}
        >
          Logout
        </button>

        {/* FOOTER */}
        <footer>
          AI Health Vault © 2026

          <p>
            AI-generated information is not a substitute for medical advice.
          </p>
        </footer>

      </main>

    </div>
  );
}

export default App;
