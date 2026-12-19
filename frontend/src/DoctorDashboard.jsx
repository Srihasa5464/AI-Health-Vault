
import React, { useState, useEffect } from "react";
import {
  loginDoctor,
  getDoctorReviewRequests,
  submitDoctorFeedback,
} from "./api";

function DoctorDashboard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [doctor, setDoctor] = useState(
    JSON.parse(localStorage.getItem("doctor") || "null")
  );

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [feedbackInputs, setFeedbackInputs] = useState({});

  // Doctor Login
  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const data = await loginDoctor(email, password);
      setDoctor(data.doctor);
      setMessage("Doctor login successful!");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Invalid email or password"
      );
    }
  };

  // Load Patient Review Requests
  const loadRequests = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getDoctorReviewRequests();
      setRequests(data.requests || []);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load review requests"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (doctor) {
      loadRequests();
    }
  }, [doctor]);

  // Submit Doctor Feedback
  const handleFeedbackSubmit = async (requestId) => {
    const feedback = feedbackInputs[requestId];

    if (!feedback || !feedback.trim()) {
      setError("Please enter feedback before submitting.");
      return;
    }

    setError("");
    setMessage("");

    try {
      await submitDoctorFeedback(requestId, feedback);

      setMessage(
        `Feedback submitted successfully for Request ID ${requestId}!`
      );

      setFeedbackInputs((prev) => ({
        ...prev,
        [requestId]: "",
      }));

      await loadRequests();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to submit feedback"
      );
    }
  };

  // Doctor Logout
  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("doctor");

    setDoctor(null);
    setRequests([]);
    setEmail("");
    setPassword("");
    setShowPassword(false);
  };

  // Doctor Login Page
  if (!doctor) {
    return (
      <div className="doctor-login-container">
        <div className="doctor-login-card">
          <h1>Doctor Login</h1>
          <p>AI Health Vault</p>

          {error && <p className="error-message">{error}</p>}

          {message && (
            <p className="success-message">{message}</p>
          )}

          <form onSubmit={handleLogin}>
            {/* Doctor Email */}
            <input
              type="email"
              placeholder="Doctor Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: "50%",
                maxWidth: "50%",
                display: "block",
                margin: "0 auto",
                boxSizing: "border-box",
                padding: "14px",
                fontSize: "18px",
              }}
            />

            {/* Doctor Password with Show/Hide */}
            <div
              style={{
                width: "50%",
                margin: "15px auto",
                position: "relative",
              }}
            >
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "14px 45px 14px 14px",
                  fontSize: "18px",
                }}
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                title={
                  showPassword ? "Hide password" : "Show password"
                }
                style={{
                  position: "absolute",
                  right: "8px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  fontSize: "20px",
                  padding: "4px",
                }}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              style={{
                width: "50%",
                display: "block",
                margin: "0 auto",
                padding: "14px",
                fontSize: "18px",
              }}
            >
              Login as Doctor
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Doctor Dashboard
  return (
    <div className="doctor-dashboard">
      <header className="doctor-header">
        <div>
          <h1>Doctor Dashboard</h1>
          <p>AI Health Vault</p>
        </div>

        <button onClick={handleLogout}>Logout</button>
      </header>

      <section className="doctor-profile">
        <h2>Welcome, {doctor.full_name}</h2>

        <p>
          <strong>Specialization:</strong>{" "}
          {doctor.specialization}
        </p>

        <p>
          <strong>Email:</strong> {doctor.email}
        </p>
      </section>

      <section className="doctor-requests">
        <div className="requests-heading">
          <h2>Patient Review Requests</h2>

          <button onClick={loadRequests}>
            Refresh Requests
          </button>
        </div>

        {error && <p className="error-message">{error}</p>}

        {message && (
          <p className="success-message">{message}</p>
        )}

        {loading && <p>Loading patient requests...</p>}

        {!loading && requests.length === 0 && (
          <p>No patient review requests available.</p>
        )}

        {requests.map((request) => (
          <div
            className="request-card"
            key={request.request_id}
          >
            <h3>Request ID: {request.request_id}</h3>

            <p>
              <strong>Patient:</strong>{" "}
              {request.patient_name}
            </p>

            <p>
              <strong>Patient Email:</strong>{" "}
              {request.patient_email}
            </p>

            <p>
              <strong>Report:</strong>{" "}
              {request.report_name}
            </p>

            <p>
              <strong>Report Type:</strong>{" "}
              {request.report_type}
            </p>

            <p>
              <strong>Request Message:</strong>{" "}
              {request.request_message || "No message"}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              <span
                className={
                  request.status === "Reviewed"
                    ? "reviewed-status"
                    : "pending-status"
                }
              >
                {request.status}
              </span>
            </p>

            {request.status !== "Reviewed" && (
              <div className="feedback-form">
                <h4>Provide Doctor Feedback</h4>

                <textarea
                  placeholder="Enter your feedback..."
                  value={
                    feedbackInputs[request.request_id] || ""
                  }
                  onChange={(e) =>
                    setFeedbackInputs((prev) => ({
                      ...prev,
                      [request.request_id]: e.target.value,
                    }))
                  }
                  rows="5"
                />

                <button
                  onClick={() =>
                    handleFeedbackSubmit(request.request_id)
                  }
                >
                  Submit Feedback
                </button>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

export default DoctorDashboard;
