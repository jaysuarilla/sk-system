import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("resident");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [backupContactNumber, setBackupContactNumber] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    console.log("Form submitted!");

    if (!username || !email || !age || !birthdate || !contactNumber || !backupContactNumber || !password || !confirmPassword) {
      setMessage("All fields are required");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match");
      setLoading(false);
      return;
    }

    try {
      console.log("Sending to server:", { username, password, role });
      const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
      const response = await fetch(`${apiBase}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          role,
          email,
          age,
          birthdate,
          contactNumber,
          backupContactNumber,
        }),
      });

      let result = null;
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        result = {
          success: false,
          message: text || response.statusText || "Unexpected server response",
        };
      }

      console.log("Server response:", result, "status:", response.status);

      if (!response.ok) {
        setMessage("Error: " + (result.message || response.statusText));
      } else if (result.success) {
        setMessage("Registration successful! Redirecting...");
        setTimeout(() => navigate("/"), 1500);
      } else {
        setMessage("Error: " + (result.message || "Registration failed"));
      }
    } catch (err) {
      console.error("Fetch error:", err);
      setMessage("Error: " + err.message);
    } finally {
      setLoading(false);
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
        <h2>Create Account</h2>
        <form onSubmit={handleSubmit}>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="resident">Resident</option>
            <option value="member">Member</option>
          </select>

          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <input
            type="number"
            placeholder="Age"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />

          <input
            type="date"
            placeholder="Birthdate"
            value={birthdate}
            onChange={(e) => setBirthdate(e.target.value)}
          />

          <input
            type="tel"
            placeholder="Contact Number"
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
          />

          <input
            type="tel"
            placeholder="Backup Contact Number"
            value={backupContactNumber}
            onChange={(e) => setBackupContactNumber(e.target.value)}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <input
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <button type="submit" disabled={loading}>
            {loading ? "Registering..." : "Register"}
          </button>
        </form>

        {message && (
          <div className="message" style={{ marginTop: "15px", color: "#333" }}>
            {message}
          </div>
        )}

        <p style={{ marginTop: "20px", color: "#333" }}>
          Already have an account? <span onClick={() => navigate("/")} style={{ cursor: 'pointer', color: '#007bff' }}>Login here</span>
        </p>
      </div>
    </div>
  );
}

export default Register;
