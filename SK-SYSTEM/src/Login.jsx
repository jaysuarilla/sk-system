import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { setAuthToken } from "./auth";

function Login() {
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isOpenHoursOpen, setIsOpenHoursOpen] = useState(true);
  const navigate = useNavigate();

  // New Password Modal States
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [changePasswordUserId, setChangePasswordUserId] = useState(null);
  const [changePasswordToken, setChangePasswordToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState("");
  const [changePasswordLoading, setChangePasswordLoading] = useState(false);

  const renderEyeIcon = (isVisible) =>
    isVisible ? (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    ) : (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );

  React.useEffect(() => {
    const checkOpenHours = async () => {
      if (document.hidden) return;
      try {
        const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
        const res = await fetch(`${apiBase}/open-hours`);
        const data = await res.json();
        if (data.success !== undefined) {
          setIsOpenHoursOpen(data.isOpen);
          if (data.isOpen) {
            setMessage((prev) =>
              prev && prev.toLowerCase().includes("closed") ? "" : prev
            );
          }
        }
      } catch (err) {
        console.error("Error checking open hours:", err);
      }
    };
    checkOpenHours();
    const intervalId = setInterval(checkOpenHours, 3000);
    const handleVisibility = () => {
      if (!document.hidden) checkOpenHours();
    };
    window.addEventListener("focus", checkOpenHours);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", checkOpenHours);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const login = async (e) => {
    e.preventDefault();

    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
      const response = await fetch(`${apiBase}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });

      const result = await response.json();

      if (result.mustChangePassword) {
        setChangePasswordUserId(result.userId);
        setChangePasswordToken(result.changePasswordToken || "");
        setShowChangePasswordModal(true);
        setMessage("");
        return;
      }

      if (!response.ok || !result.success) {
        setMessage(result.message || "Invalid credentials!");
        return;
      }

      localStorage.setItem("currentUser", JSON.stringify(result.user));
      setAuthToken(result.token || "");
      if (result.logId) {
        localStorage.setItem("currentLogId", String(result.logId));
      } else {
        localStorage.removeItem("currentLogId");
      }
      navigate("/dashboard");
    } catch (error) {
      console.error("Login error:", error);
      setMessage("Unable to connect to the server.");
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setChangePasswordError("");

    if (!newPassword || !confirmPassword) {
      setChangePasswordError("Please fill in both password fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setChangePasswordError("Passwords do not match!");
      return;
    }

    setChangePasswordLoading(true);
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
      const res = await fetch(`${apiBase}/change-initial-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: changePasswordUserId, newPassword, changePasswordToken }),
      });
      const data = await res.json();
      if (data.success) {
        setShowChangePasswordModal(false);
        setNewPassword("");
        setConfirmPassword("");
        setPassword("");
        setMessage("Password updated successfully! Please log in with your new password.");
      } else {
        setChangePasswordError(data.message || "Failed to update password.");
      }
    } catch (err) {
      console.error("Error changing initial password:", err);
      setChangePasswordError("Network error occurred.");
    } finally {
      setChangePasswordLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="header">
        <div className="logo-left">
          <img src="/logo.1.png" alt="SK Logo" height="60" />
        </div>
        <div className="header-text">
          <h1>SANGGUNIANG KABATAAN (SK) MANAGEMENT SYSTEM</h1>
          <p>1920 Visayan Ave. Corner Mindoro Street Sampaloc Manila</p>
        </div>
        <div className="logo-right">
          <img src="/logo.png" alt="SK Logo" height="60" />
        </div>
      </div>

      <div className="container">
        <h2>Login</h2>

        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="admin">Admin</option>
          <option value="resident">Resident</option>
          <option value="member">Member</option>
        </select>

        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <div className="password-input-wrapper">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            title={showPassword ? "Hide password" : "Show password"}
          >
            {renderEyeIcon(showPassword)}
          </button>
        </div>

        <button onClick={login}>Login</button>

        <p>
          Don't have an account?{" "}
          {isOpenHoursOpen ? (
            <a href="/register">Register Here</a>
          ) : (
            <span 
              style={{ color: "#ef4444", cursor: "not-allowed", fontWeight: "bold" }}
              onClick={() => setMessage("Registration is closed. Office is currently closed.")}
              title="Registration is closed when office hours are closed"
            >
              Registration is closed
            </span>
          )}
        </p>

        <p>{message}</p>
      </div>

      {showChangePasswordModal && (
        <div className="permission-modal-overlay">
          <div className="account-modal create-account-modal">
            <div className="modal-header">
              <h3>Create New Password</h3>
            </div>
            <form onSubmit={handleChangePasswordSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: "14px", color: "#64748b", margin: "0 0 12px 0", textAlign: "left" }}>
                  This is your first login. Please input a new password for your account.
                </p>
                {changePasswordError && (
                  <div style={{ color: "#dc2626", fontSize: "13px", textAlign: "left", fontWeight: "600" }}>
                    {changePasswordError}
                  </div>
                )}
                <div className="form-group">
                  <label>New Password</label>
                  <div className="password-input-wrapper">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                      title={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {renderEyeIcon(showNewPassword)}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label>Confirm New Password</label>
                  <div className="password-input-wrapper">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      title={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {renderEyeIcon(showConfirmPassword)}
                    </button>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => {
                    setShowChangePasswordModal(false);
                    setNewPassword("");
                    setConfirmPassword("");
                    setChangePasswordError("");
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-save" disabled={changePasswordLoading}>
                  {changePasswordLoading ? "Saving..." : "Save New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;