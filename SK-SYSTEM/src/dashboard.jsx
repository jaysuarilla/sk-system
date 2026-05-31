import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Dashboard() {
  const [user, setUser] = useState(null);
  const [activePage, setActivePage] = useState("registered");
  const [showDropdown, setShowDropdown] = useState(false);
  const [showResidentMenu, setShowResidentMenu] = useState(false);
  const [residentPage, setResidentPage] = useState("profile");
  const navigate = useNavigate();

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));


    if (
      !currentUser ||
      (currentUser.role !== "admin" && currentUser.role !== "member" && currentUser.role !== "resident")
    ) {
      navigate("/");
    } else {
      setUser(currentUser);
      if (currentUser.role === "member") {
        setActivePage("approved");
      }
    }
  }, [navigate]);

  const logout = () => {
    localStorage.removeItem("currentUser");
    navigate("/");
  };

  if (!user) return null;
  const counts = {
    registered: 253,
    approved: 128,
    rejected: 45,
    logs: 156,
    reviewed: 128,
  };

  let firstCardValue = counts.registered;
  let firstCardLabel = "REGISTERED";
  if (activePage === "approved") {
    firstCardValue = counts.approved;
    firstCardLabel = "APPROVED";
  } else if (activePage === "rejected") {
    firstCardValue = counts.rejected;
    firstCardLabel = "REJECTED";
  } else if (activePage === "logs") {
    firstCardValue = counts.logs;
    firstCardLabel = "LOGS";
  }

  return (
    <div className={`dashboard-wrapper ${user.role}`}>

      {/* HEADER */}
      <div className="top-header">
        <div className="logo-left">
          <img src="/logo.1.png" alt="logo" height="280" />
        </div>

        <div className="header-text">
          <h1>SANGGUNIANG KABATAAN (SK)</h1>
          <p>1920 Visayan Ave. Corner Mindoro Street Sampaloc Manila</p>
        </div>

        <div className="logo-right">
          <img src="/logo.png" alt="logo" height="250" />
        </div>
      </div>

      {user.role === "resident" ? (
        <div className="main-section">
          <div className="resident-sidebar">
            <ul>
              <li
                className={residentPage === "profile" ? "active" : ""}
                onClick={() => setResidentPage("profile")}
              >
                <img src="/person.png" className="sidebar-icon" alt="Profile icon" />
                My Profile
              </li>
              <li
                className={residentPage === "credentials" ? "active" : ""}
                onClick={() => setResidentPage("credentials")}
              >
                <img src="/docu.png" className="sidebar-icon sidebar-icon--small" alt="Credentials icon" />
                Credentials
              </li>
              <li
                className={residentPage === "disbursement" ? "active" : ""}
                onClick={() => setResidentPage("disbursement")}
              >
                <img src="/Disbursement.png" className="sidebar-icon" alt="Disbursement icon" />
                Disbursement
              </li>
            </ul>
          </div>

          <div className="content">
            <div className="title-wrapper">
              <h2 className={`title-box ${residentPage}`}>
                {residentPage === "profile" ? "MY PROFILE" : residentPage === "credentials" ? "CREDENTIALS" : "DISBURSEMENT"}
                <span 
                  className="menu-icon" 
                  onClick={() => setShowDropdown(!showDropdown)}
                >
                  ⋮
                </span>
              </h2>
              {showDropdown && (
                <div className="title-dropdown">
                  <div className="dropdown-item" onClick={() => { logout(); setShowDropdown(false); }}>Logout</div>
                  <div className="dropdown-item">Account</div>
                </div>
              )}
            </div>

            {residentPage === "credentials" ? (
              <div className="resident-credentials-section">
                <div className="credentials-uploads">
                  <div className="upload-item">
                    <label>Birth Certificate</label>
                    <input type="file" />
                  </div>
                  <div className="upload-item">
                    <label>COG / Certificate of Grades</label>
                    <input type="file" />
                  </div>
                  <div className="upload-item">
                    <label>Student ID</label>
                    <input type="file" />
                  </div>
                  <div className="upload-item">
                    <label>Certificate of Residency</label>
                    <input type="file" />
                  </div>
                </div>
              </div>
            ) : residentPage === "profile" ? (
              <div className="resident-profile-section">
                <p>Profile information will be uploaded by the admin.</p>
              </div>
            ) : (
              <div className="resident-disbursement-section">
                <p>Announcements will be posted by the admin.</p>
                {/* Future: list of announcements */}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="main-section">
          <div className="sidebar">
            <ul>
            {user.role === "admin" && (
              <>
                <li 
                  className={(activePage === "registered" ? "active " : "") + "registered"}
                  onClick={() => setActivePage("registered")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Registered Applicant
                </li>

                <li 
                  className={(activePage === "approved" ? "active " : "") + "approved"}
                  onClick={() => setActivePage("approved")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Approved Applicant
                </li>

                <li 
                  className={(activePage === "rejected" ? "active " : "") + "rejected"}
                  onClick={() => setActivePage("rejected")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Rejected Applicant
                </li>
              </>
            )}

            {user.role === "member" && (
              <>
                <li 
                  className={(activePage === "registered" ? "active " : "") + "registered"}
                  onClick={() => setActivePage("registered")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Registered Applicant
                </li>

                <li 
                  className={(activePage === "approved" ? "active " : "") + "approved"}
                  onClick={() => setActivePage("approved")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Approved Applicant
                </li>

                <li 
                  className={(activePage === "rejected" ? "active " : "") + "rejected"}
                  onClick={() => setActivePage("rejected")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Rejected Applicant
                </li>
              </>
            )}

            <li 
              className={(activePage === "logs" ? "active " : "") + "sklogs"}
              onClick={() => setActivePage("logs")}
            >
              <img src="/docu.png" className="sidebar-icon" alt="icon" />
              SK Logs
            </li>
          </ul>
        </div>

        <div className="content">

          
          <div className="title-wrapper">
            <h2 className={`title-box ${activePage}`}>
              {activePage === "logs" ? "SK LOGS" : `${activePage.toUpperCase()} APPLICANTS`}
              <span 
                className="menu-icon" 
                onClick={() => setShowDropdown(!showDropdown)}
              >
                ⋮
              </span>
            </h2>
            {showDropdown && (
              <div className="title-dropdown">
                <div className="dropdown-item" onClick={() => { logout(); setShowDropdown(false); }}>Logout</div>
                <div className="dropdown-item">Account</div>
              </div>
            )}
          </div>

          
          <div className="cards">
            <div className={`card ${activePage}-card`}>
              <h3>{firstCardValue}</h3>
              <p className={`${activePage}-label`}>{firstCardLabel}</p>
            </div>

            <div className="card open-hours-card">
              <h3 style={{ color: "red" }}>00:00:00</h3>
              <p className="open-hours-label">OPEN HOURS</p>
            </div>

            <div className="card reviewed-card">
              <h3 style={{ color: "#9acd32" }}>128</h3>
              <p className="reviewed-label">REVIEWED</p>
            </div>
          </div>

          
          <table>
            <thead>
              <tr>
                <th>Last Name</th>
                <th>First Name</th>
                <th>Middle Name</th>
                <th>Age</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {/* Example accounts removed - populate with real data */}
            </tbody>
          </table>

        </div>
      </div>
      )}
    </div>
  );
}

export default Dashboard;