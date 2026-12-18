import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("resident");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [age, setAge] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [backupContactNumber, setBackupContactNumber] = useState("");
  const [gender, setGender] = useState("");
  const [school, setSchool] = useState("");
  const [schoolLevel, setSchoolLevel] = useState("");
  const [gradeNumber, setGradeNumber] = useState("");
  const [fullname, setFullname] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOpenHoursOpen, setIsOpenHoursOpen] = useState(true);
  const navigate = useNavigate();

  React.useEffect(() => {
    const checkOpenHours = async () => {
      if (document.hidden) return;
      try {
        const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
        const res = await fetch(`${apiBase}/open-hours`);
        const data = await res.json();
        if (data.success !== undefined) {
          setIsOpenHoursOpen(data.isOpen);
          if (!data.isOpen) {
            setMessage((prev) =>
              !prev || prev.includes("Registration is closed")
                ? "Registration is closed. Office is currently closed."
                : prev
            );
          } else {
            setMessage((prev) =>
              prev === "Registration is closed. Office is currently closed." ? "" : prev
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

  const getAgeError = (birthdateVal, roleVal) => {
    if (!birthdateVal) return "";
    const parts = birthdateVal.split("-");
    if (parts.length !== 3) return "";
    const birthYear = parseInt(parts[0], 10);
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthYear;
    const m = today.getMonth() - birthMonth;
    if (m < 0 || (m === 0 && today.getDate() < birthDay)) {
      calculatedAge--;
    }
    const finalAge = calculatedAge >= 0 ? calculatedAge : 0;
    if (roleVal === "resident") {
      if (finalAge < 12) return "Applicant is underage";
      if (finalAge > 18) return "Applicant is overage";
    }
    return "";
  };

  const handleBirthdateChange = (value) => {
    setBirthdate(value);
    if (!value) {
      setAge("");
      setMessage("");
      return;
    }
    const parts = value.split("-");
    if (parts.length !== 3) {
      setAge("");
      setMessage("");
      return;
    }
    const birthYear = parseInt(parts[0], 10);
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthYear;
    const m = today.getMonth() - birthMonth;
    if (m < 0 || (m === 0 && today.getDate() < birthDay)) {
      calculatedAge--;
    }
    setAge(calculatedAge >= 0 ? calculatedAge.toString() : "0");

    const err = getAgeError(value, role);
    setMessage(err);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!isOpenHoursOpen) {
      setMessage("Registration is closed. Office is currently closed.");
      setLoading(false);
      return;
    }

    const finalGradeLevel = schoolLevel && gradeNumber ? `${schoolLevel} Grade ${gradeNumber}` : "";

    if (
      !username ||
      !email ||
      !address ||
      !age ||
      !birthdate ||
      !contactNumber ||
      !backupContactNumber ||
      !password ||
      !confirmPassword ||
      (role === "resident" && (!gender || !school || !schoolLevel || !gradeNumber || !fullname))
    ) {
      setMessage("All fields are required");
      setLoading(false);
      return;
    }

    const ageError = getAgeError(birthdate, role);
    if (ageError) {
      setMessage(ageError);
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
          address,
          age,
          birthdate,
          contactNumber,
          backupContactNumber,
          gender,
          school,
          gradeLevel: finalGradeLevel,
          fullname,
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

      <div className="container register-container-landscape">
        <h2>Create Account</h2>
        {!isOpenHoursOpen && (
          <div style={{ padding: "12px 20px", background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", borderRadius: "8px", fontWeight: "700", marginBottom: "20px", textAlign: "center" }}>
            Registration is currently closed. Office hours are closed.
          </div>
        )}
        <form onSubmit={handleSubmit} className="register-grid-form">
          <div className="form-column">
            {role === "resident" && (
              <input
                type="text"
                placeholder="Full Name"
                value={fullname}
                onChange={(e) => setFullname(e.target.value)}
              />
            )}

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
              type="text"
              placeholder="Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />

            <input
              type="date"
              placeholder="Birthdate"
              value={birthdate}
              onChange={(e) => handleBirthdateChange(e.target.value)}
            />

            <input
              type="number"
              placeholder="Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              readOnly
            />

            {role === "resident" && (
              <select 
                value={gender} 
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            )}
          </div>

          <div className="form-column">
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

            {role === "resident" && (
              <>
                <input
                  type="text"
                  placeholder="Current School"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                />

                <select
                  value={schoolLevel}
                  onChange={(e) => {
                    setSchoolLevel(e.target.value);
                    setGradeNumber("");
                  }}
                >
                  <option value="">Select School Level</option>
                  <option value="Junior Highschool">Junior Highschool</option>
                  <option value="Senior Highschool">Senior Highschool</option>
                </select>

                <select
                  value={gradeNumber}
                  onChange={(e) => setGradeNumber(e.target.value)}
                  disabled={!schoolLevel}
                >
                  <option value="">
                    {!schoolLevel
                      ? "Select Grade (Choose Level First)"
                      : schoolLevel === "Senior Highschool"
                      ? "Select Grade (11, 12)"
                      : "Select Grade (7, 8, 9, 10)"}
                  </option>
                  {schoolLevel === "Junior Highschool" && (
                    <>
                      <option value="7">7</option>
                      <option value="8">8</option>
                      <option value="9">9</option>
                      <option value="10">10</option>
                    </>
                  )}
                  {schoolLevel === "Senior Highschool" && (
                    <>
                      <option value="11">11</option>
                      <option value="12">12</option>
                    </>
                  )}
                </select>
              </>
            )}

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
          </div>

          <div className="form-actions-full">
            <button type="submit" disabled={!isOpenHoursOpen || loading} style={!isOpenHoursOpen ? { background: "#cbd5e1", cursor: "not-allowed", opacity: 0.6 } : {}}>
              {!isOpenHoursOpen ? "REGISTRATION CLOSED" : (loading ? "Registering..." : "Register")}
            </button>
          </div>
        </form>

        {message && (
          <div 
            className="message" 
            style={{ 
              marginTop: "15px", 
              color: message.includes("successful") ? "#16a34a" : "#ef4444", 
              fontWeight: "700",
              fontSize: "15px"
            }}
          >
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
