import { useState } from "react";
import { loginPatient, loginDoctor } from "./api";
import "./Login.css";

function Login({ onLogin }) {
  // Patient Login States
  const [patientEmail, setPatientEmail] = useState("");
  const [patientPassword, setPatientPassword] = useState("");
  const [patientError, setPatientError] = useState("");
  const [patientLoading, setPatientLoading] = useState(false);

  // Doctor Login States
  const [doctorEmail, setDoctorEmail] = useState("");
  const [doctorPassword, setDoctorPassword] = useState("");
  const [doctorError, setDoctorError] = useState("");
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [showDoctorPassword, setShowDoctorPassword] = useState(false);

  // Patient Login
  const handlePatientLogin = async (e) => {
    e.preventDefault();
    setPatientError("");
    setPatientLoading(true);

    try {
      const data = await loginPatient(
        patientEmail,
        patientPassword
      );

      onLogin(data.patient);
    } catch (err) {
      setPatientError(
        err.response?.data?.detail ||
          "Patient login failed. Please try again."
      );
    } finally {
      setPatientLoading(false);
    }
  };

  // Doctor Login
  const handleDoctorLogin = async (e) => {
    e.preventDefault();
    setDoctorError("");
    setDoctorLoading(true);

    try {
      await loginDoctor(doctorEmail, doctorPassword);

      // Open Doctor Dashboard after successful login
      window.location.href = "/?doctor=1";
    } catch (err) {
      setDoctorError(
        err.response?.data?.detail ||
          "Doctor login failed. Please try again."
      );
    } finally {
      setDoctorLoading(false);
    }
  };

  return (
    <div className="login-container">

      <div className="login-cards-wrapper">

        {/* PATIENT LOGIN CARD */}
        <div className="login-card">

          <div className="login-logo">🏥</div>

          <h1>AI Health Vault</h1>

          <p className="login-subtitle">
            Patient Login
            <br />
            Your Health, Safely Managed
          </p>

          <form onSubmit={handlePatientLogin}>

            <label>Email Address</label>

            <input
              type="email"
              placeholder="Enter your email"
              value={patientEmail}
              onChange={(e) =>
                setPatientEmail(e.target.value)
              }
              required
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter your password"
              value={patientPassword}
              onChange={(e) =>
                setPatientPassword(e.target.value)
              }
              required
            />

            {patientError && (
              <p className="login-error">
                {patientError}
              </p>
            )}

            <button type="submit" disabled={patientLoading}>
              {patientLoading
                ? "Logging in..."
                : "Login as Patient"}
            </button>

          </form>

          <p className="login-footer">
            Secure Patient Login
          </p>

        </div>


        {/* DOCTOR LOGIN CARD */}
        <div className="login-card">

          <div className="login-logo">🩺</div>

          <h1>AI Health Vault</h1>

          <p className="login-subtitle">
            Doctor Login
            <br />
            Secure Healthcare Access
          </p>

          <form onSubmit={handleDoctorLogin}>

            <label>Email Address</label>

            <input
              type="email"
              placeholder="Enter doctor email"
              value={doctorEmail}
              onChange={(e) =>
                setDoctorEmail(e.target.value)
              }
              required
            />

            <label>Password</label>

            <div className="doctor-password-wrapper">

              <input
                type={
                  showDoctorPassword
                    ? "text"
                    : "password"
                }
                placeholder="Enter password"
                value={doctorPassword}
                onChange={(e) =>
                  setDoctorPassword(e.target.value)
                }
                required
              />

              <button
                type="button"
                className="doctor-password-toggle"
                onClick={() =>
                  setShowDoctorPassword((prev) => !prev)
                }
              >
                {showDoctorPassword ? "🙈" : "👁️"}
              </button>

            </div>

            {doctorError && (
              <p className="login-error">
                {doctorError}
              </p>
            )}

            <button type="submit" disabled={doctorLoading}>
              {doctorLoading
                ? "Logging in..."
                : "Login as Doctor"}
            </button>

          </form>

          <p className="login-footer">
            Secure Doctor Login
          </p>

        </div>

      </div>

    </div>
  );
}

export default Login;