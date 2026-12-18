import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch, clearAuthSession, getAuthToken } from "./auth";

function Dashboard() {
  const [user, setUser] = useState(null);
  const [activePage, setActivePage] = useState("registered");
  const [showDropdown, setShowDropdown] = useState(false);
  const [showResidentMenu, setShowResidentMenu] = useState(false);
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [residentPage, setResidentPage] = useState("profile");
  const [profileImage, setProfileImage] = useState("");
  const [profileData, setProfileData] = useState({
    age: "",
    gender: "",
    school: "",
    address: "",
  });
  const [credentialUploads, setCredentialUploads] = useState({
    birthCertificate: [],
    grades: [],
    studentId: [],
    residency: [],
  });
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountFormData, setAccountFormData] = useState({
    password: "",
    contactNumber: "",
  });
  const [residentStats, setResidentStats] = useState({
    registered: 0,
    approved: 0,
    rejected: 0,
    hold: 0,
    reviewed: 0,
  });
  const [residentList, setResidentList] = useState([]);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [showOpenHoursModal, setShowOpenHoursModal] = useState(false);
  const [renewalTimerSeconds, setRenewalTimerSeconds] = useState(0);
  const [renewalTimerRunning, setRenewalTimerRunning] = useState(false);
  const [showRenewalHoursModal, setShowRenewalHoursModal] = useState(false);
  const [expandedResidents, setExpandedResidents] = useState({});
  const expandedResidentsRef = useRef({});
  const [residentUploads, setResidentUploads] = useState({});
  const [reviewedResidentIds, setReviewedResidentIds] = useState([]);
  const [activeActionMenuResidentId, setActiveActionMenuResidentId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [hasEditPermission, setHasEditPermission] = useState(false);
  const [editRequestStatus, setEditRequestStatus] = useState("none");
  const [showEditPermissionModal, setShowEditPermissionModal] = useState(false);
  const [logsList, setLogsList] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [logsSubTab, setLogsSubTab] = useState("sessions");
  const [activityFilter, setActivityFilter] = useState("all");
  const [editRequestsList, setEditRequestsList] = useState([]);
  const [lastNotificationReadTime, setLastNotificationReadTime] = useState(
    Number(localStorage.getItem("lastNotificationReadTime") || 0)
  );
  const navigate = useNavigate();

  // Announcement States
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementMessage, setAnnouncementMessage] = useState("");
  const [announcementTarget, setAnnouncementTarget] = useState("all");
  const [announcementSendEmail, setAnnouncementSendEmail] = useState(true);
  const [announcementSendDisbursement, setAnnouncementSendDisbursement] = useState(true);
  const [announcementStatus, setAnnouncementStatus] = useState(null);
  const [submittingAnnouncement, setSubmittingAnnouncement] = useState(false);
  const [residentAnnouncements, setResidentAnnouncements] = useState([]);
  const [loadingResidentAnnouncements, setLoadingResidentAnnouncements] = useState(false);
  const [allAnnouncements, setAllAnnouncements] = useState([]);
  const [loadingAllAnnouncements, setLoadingAllAnnouncements] = useState(false);

  // Create Member Account States
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false);
  const [createAccountData, setCreateAccountData] = useState({
    fullname: "",
    username: "",
    password: "",
  });
  const [createAccountLoading, setCreateAccountLoading] = useState(false);

  const handleCreateAccountSubmit = async (e) => {
    e.preventDefault();
    if (!createAccountData.fullname || !createAccountData.username || !createAccountData.password) {
      alert("Please fill in all fields (Name, Username, Password).");
      return;
    }
    setCreateAccountLoading(true);
    try {
      const response = await authFetch("/api/create-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createAccountData),
      });
      const data = await response.json();
      if (data.success) {
        alert("Member account created successfully!");
        setCreateAccountData({ fullname: "", username: "", password: "" });
        setShowCreateAccountModal(false);
      } else {
        alert("Failed to create account: " + (data.message || "Unknown server error"));
      }
    } catch (err) {
      console.error("Error creating account:", err);
      alert("An error occurred while creating the account: " + (err.message || err));
    } finally {
      setCreateAccountLoading(false);
    }
  };

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));
    const token = getAuthToken();

    if (
      !currentUser ||
      !token ||
      (currentUser.role !== "admin" && currentUser.role !== "member" && currentUser.role !== "resident")
    ) {
      clearAuthSession();
      navigate("/");
    } else {
      setUser(currentUser);
      setProfileImage(currentUser.profileImage || "");
      setProfileData({
        age: currentUser.age || currentUser.profileAge || "",
        gender: currentUser.gender || "",
        school: currentUser.school || "",
        address: currentUser.address || "",
      });
      setCredentialUploads(
        currentUser.credentials || {
          birthCertificate: [],
          grades: [],
          studentId: [],
          residency: [],
        }
      );
      setAccountFormData({
        password: "",
        contactNumber: currentUser.contact_number || currentUser.contactNumber || "",
      });
      if (currentUser.role === "admin") {
        setHasEditPermission(true);
      } else if (currentUser.role === "member") {
        setActivePage("profile");
        checkEditRequestStatus(currentUser.id);
      }
      if (currentUser.role === "resident") {
        fetchOwnResidentUploads(currentUser.id);
      }
    }
  }, [navigate]);

  useEffect(() => {
    expandedResidentsRef.current = expandedResidents;
  }, [expandedResidents]);

  const fetchOwnResidentUploads = async (userId) => {
    try {
      const response = await authFetch(`/api/resident-uploads/${userId}`);
      const data = await response.json();
      if (data.success) {
        const grouped = {
          birthCertificate: [],
          grades: [],
          studentId: [],
          residency: [],
        };
        (data.uploads || []).forEach((item) => {
          const cat = item.type;
          if (grouped[cat]) {
            grouped[cat].push({
              id: item.id,
              name: item.original_name,
              filename: item.filename,
              uploadedAt: item.uploaded_at,
            });
          }
        });
        setCredentialUploads(grouped);
      }
    } catch (error) {
      console.error("Failed to load resident uploads:", error);
    }
  };

  const syncCurrentResidentUser = async (userId) => {
    try {
      const response = await authFetch(`/api/users/${userId}`);
      const data = await response.json();
      if (data.success && data.user) {
        const latest = data.user;
        setUser((prev) => {
          if (!prev) return latest;
          const changed =
            prev.approved !== latest.approved ||
            prev.approved_at !== latest.approved_at ||
            prev.rejected_at !== latest.rejected_at ||
            prev.fullname !== latest.fullname ||
            prev.email !== latest.email ||
            prev.contact_number !== latest.contact_number ||
            prev.school !== latest.school ||
            prev.address !== latest.address ||
            prev.gender !== latest.gender ||
            prev.age !== latest.age ||
            prev.grade_level !== latest.grade_level;
          if (!changed) return prev;
          const merged = { ...prev, ...latest };
          localStorage.setItem("currentUser", JSON.stringify(merged));
          setProfileData({
            age: merged.age || "",
            gender: merged.gender || "",
            school: merged.school || "",
            address: merged.address || "",
          });
          return merged;
        });
      }
    } catch (error) {
      console.error("Failed to sync resident account:", error);
    }
  };

  const refreshExpandedResidentUploads = async () => {
    const expandedIds = Object.keys(expandedResidentsRef.current).filter(
      (id) => expandedResidentsRef.current[id]
    );
    if (expandedIds.length === 0) return;

    await Promise.all(
      expandedIds.map(async (residentId) => {
        try {
          const response = await authFetch(`/api/resident-uploads/${residentId}`);
          const data = await response.json();
          if (data.success) {
            setResidentUploads((prev) => ({
              ...prev,
              [residentId]: data.uploads || [],
            }));
          }
        } catch (error) {
          console.error(`Error refreshing uploads for resident ${residentId}:`, error);
        }
      })
    );
  };

  const fetchResidentStats = async () => {
    try {
      const response = await authFetch("/api/resident-stats");
      const data = await response.json();
      if (data.success) {
        setResidentStats({
          registered: data.registered || 0,
          approved: data.approved || 0,
          rejected: data.rejected || 0,
          hold: data.hold || 0,
          reviewed: data.reviewed || 0,
        });
      }
    } catch (error) {
      console.error("Failed to load resident stats:", error);
    }
  };

  const fetchResidentList = async () => {
    try {
      const response = await authFetch("/api/resident-list");
      const data = await response.json();
      if (data.success) {
        setResidentList(data.residents || []);
      }
    } catch (error) {
      console.error("Failed to load resident list:", error);
    }
  };

  const fetchSkLogs = async () => {
    try {
      const response = await authFetch("/api/sk-logs");
      const data = await response.json();
      if (data.success) {
        setLogsList(data.logs || []);
      }
    } catch (error) {
      console.error("Failed to load sk logs:", error);
    }
  };

  const fetchActivityLogs = async () => {
    try {
      const response = await authFetch("/api/activity-logs");
      const data = await response.json();
      if (data.success) {
        setActivityLogs(data.activities || []);
      }
    } catch (error) {
      console.error("Failed to load activity logs:", error);
    }
  };

  const fetchAllEditRequests = async () => {
    try {
      const response = await authFetch("/api/edit-requests");
      const data = await response.json();
      if (data.success) {
        setEditRequestsList(data.requests || []);
      }
    } catch (error) {
      console.error("Failed to load edit requests:", error);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await authFetch("/api/all-uploads");
      const data = await response.json();
      if (data.success) {
        setNotifications(data.uploads || []);
      }
    } catch (error) {
      console.error("Failed to load notifications:", error);
    }
  };

  const checkEditRequestStatus = async (userId) => {
    try {
      const response = await authFetch(`/api/edit-requests/status/${userId}`);
      const data = await response.json();
      if (data.success) {
        setEditRequestStatus(data.status);
        if (data.status === "approved") {
          setHasEditPermission(true);
        } else {
          setHasEditPermission(false);
        }
      }
    } catch (error) {
      console.error("Error checking edit request status:", error);
    }
  };

  const handleSubmitEditRequest = async () => {
    try {
      const response = await authFetch("/api/edit-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId: user.id, username: user.username }),
      });
      const data = await response.json();
      if (data.success) {
        setEditRequestStatus("pending");
      }
    } catch (error) {
      console.error("Error submitting edit request:", error);
    }
  };

  const fetchResidentAnnouncements = async (userId, silent = false) => {
    if (!silent) setLoadingResidentAnnouncements(true);
    try {
      const response = await authFetch(`/api/announcements/resident/${userId}`);
      const data = await response.json();
      if (data.success) {
        setResidentAnnouncements(data.announcements || []);
      }
    } catch (error) {
      console.error("Failed to load announcements:", error);
    } finally {
      if (!silent) setLoadingResidentAnnouncements(false);
    }
  };

  const handlePostAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcementSendEmail && !announcementSendDisbursement) {
      setAnnouncementStatus({
        type: "error",
        text: "Please select at least one sending method (Email or Disbursement Board)."
      });
      return;
    }

    setSubmittingAnnouncement(true);
    setAnnouncementStatus(null);

    try {
      const response = await authFetch("/api/announcements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: announcementTitle,
          message: announcementMessage,
          targetAudience: announcementTarget,
          sendEmail: announcementSendEmail,
          sendDisbursement: announcementSendDisbursement
        })
      });

      const data = await response.json();
      if (data.success) {
        setAnnouncementStatus({
          type: "success",
          text: data.message || "Announcement posted successfully!"
        });
        setAnnouncementTitle("");
        setAnnouncementMessage("");
        setAnnouncementTarget("all");
        setAnnouncementSendEmail(true);
        setAnnouncementSendDisbursement(true);
        fetchAnnouncements();
        
        // Hide success message after 5 seconds
        setTimeout(() => setAnnouncementStatus(null), 5000);
      } else {
        setAnnouncementStatus({
          type: "error",
          text: data.message || "Failed to post announcement."
        });
      }
    } catch (error) {
      console.error("Error posting announcement:", error);
      setAnnouncementStatus({
        type: "error",
        text: "An error occurred while communicating with the server."
      });
    } finally {
      setSubmittingAnnouncement(false);
    }
  };

  const fetchAnnouncements = async (silent = false) => {
    if (!silent) setLoadingAllAnnouncements(true);
    try {
      const response = await authFetch("/api/announcements");
      const data = await response.json();
      if (data.success) {
        setAllAnnouncements(data.announcements || []);
      }
    } catch (error) {
      console.error("Failed to fetch all announcements:", error);
    } finally {
      if (!silent) setLoadingAllAnnouncements(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    if (!window.confirm("Are you sure you want to delete this announcement?")) return;
    try {
      const response = await authFetch(`/api/announcements/${id}`, {
        method: "DELETE"
      });
      const data = await response.json();
      if (data.success) {
        alert("Announcement deleted successfully!");
        fetchAnnouncements();
      } else {
        alert(data.message || "Failed to delete announcement.");
      }
    } catch (error) {
      console.error("Error deleting announcement:", error);
      alert("An error occurred while communicating with the server.");
    }
  };

  const handleApproveEditRequest = async (requestId) => {
    try {
      const response = await authFetch("/api/edit-requests/approve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ requestId }),
      });
      const data = await response.json();
      if (data.success) {
        fetchNotifications();
        if (user && user.role === "admin") {
          fetchAllEditRequests();
        }
      } else {
        alert("Failed to approve request: " + data.message);
      }
    } catch (error) {
      console.error("Error approving request:", error);
    }
  };

  const handleStatusChange = async (residentId, newStatus) => {
    if (user.role === "member" && !hasEditPermission) {
      setShowEditPermissionModal(true);
      return;
    }
    try {
      const response = await authFetch(`/api/resident-status/${residentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          approved: newStatus,
          performedBy: user.fullname || user.username,
          performedByRole: user.role,
          sourcePage: activePage,
        }),
      });
      const data = await response.json();
      if (data.success) {
        fetchResidentStats();
        fetchResidentList();
        fetchActivityLogs();
      } else {
        alert("Failed to update status: " + data.message);
      }
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Error connecting to server.");
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    if (user.role === "admin" || user.role === "member") {
      fetchResidentStats();
      fetchResidentList();
      fetchNotifications();
      fetchSkLogs();
      fetchActivityLogs();
      if (user.role === "admin") {
        fetchAllEditRequests();
        fetchAnnouncements();
      }
    } else if (user.role === "resident") {
      syncCurrentResidentUser(user.id);
      fetchResidentAnnouncements(user.id);
      fetchOwnResidentUploads(user.id);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (user && user.role === "resident" && residentPage === "disbursement") {
      fetchResidentAnnouncements(user.id, true);
    }
  }, [residentPage, user?.id, user?.role]);

  useEffect(() => {
    if (user && user.role === "admin" && activePage === "announcement") {
      fetchAnnouncements(true);
    }
  }, [activePage, user?.role]);

  useEffect(() => {
    if (!user?.id) return;

    const runBackgroundSync = () => {
      if (document.hidden) return;

      if (user.role === "admin" || user.role === "member") {
        fetchNotifications();
        fetchResidentStats();
        fetchResidentList();
        fetchSkLogs();
        fetchActivityLogs();
        refreshExpandedResidentUploads();
        if (user.role === "admin") {
          fetchAllEditRequests();
          fetchAnnouncements(true);
        }
        if (user.role === "member") {
          checkEditRequestStatus(user.id);
        }
      } else if (user.role === "resident") {
        syncCurrentResidentUser(user.id);
        fetchResidentAnnouncements(user.id, true);
        fetchOwnResidentUploads(user.id);
      }
    };

    const syncInterval = setInterval(runBackgroundSync, 4000);
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        runBackgroundSync();
      }
    };

    window.addEventListener("focus", runBackgroundSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(syncInterval);
      window.removeEventListener("focus", runBackgroundSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (user && user.role === "member" && editRequestStatus === "approved") {
      setHasEditPermission(true);
      if (showEditPermissionModal) {
        const timer = setTimeout(() => {
          setShowEditPermissionModal(false);
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [editRequestStatus, showEditPermissionModal, user]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showAvatarMenu && !event.target.closest(".profile-left-side")) {
        setShowAvatarMenu(false);
      }
      if (showDropdown && !event.target.closest(".title-wrapper")) {
        setShowDropdown(false);
      }
      if (showNotifications && !event.target.closest(".notification-bell-container")) {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAvatarMenu, showDropdown, showNotifications]);

  const handleProfileImageChange = (event) => {
    const file = event.target.files[0];
    if (!file || !user) return;

    const reader = new FileReader();
    reader.onload = () => {
      const updatedUser = { ...user, profileImage: reader.result };
      setUser(updatedUser);
      setProfileImage(reader.result);
      localStorage.setItem("currentUser", JSON.stringify(updatedUser));
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteProfileImage = () => {
    if (!user) return;
    const updatedUser = { ...user, profileImage: "" };
    setUser(updatedUser);
    setProfileImage("");
    localStorage.setItem("currentUser", JSON.stringify(updatedUser));
  };

  const handleCredentialUpload = async (category, event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length || !user) return;

    if (residentPage === "renewal" && (!renewalTimerRunning || renewalTimerSeconds <= 0)) {
      alert("Renewal is currently closed. Office renewal hours are closed.");
      event.target.value = "";
      return;
    }

    if (category !== "grades" && category !== "studentId") {
      if ((credentialUploads[category] || []).length >= 1) {
        alert("Only 1 file can be uploaded for this document.");
        event.target.value = "";
        return;
      }
    }

    for (const file of files) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userId", user.id);
      formData.append("type", category);
      formData.append("isRenewal", residentPage === "renewal" ? "true" : "false");

      try {
        const response = await authFetch("/api/upload-credential", {
          method: "POST",
          body: formData,
        });
        const result = await response.json();
        if (result.success) {
          const newUpload = {
            id: result.file.id,
            name: result.file.original_name,
            filename: result.file.filename,
            uploadedAt: new Date().toLocaleString(),
          };
          setCredentialUploads((prev) => {
            const updated = {
              ...prev,
              [category]: [...(prev[category] || []), newUpload],
            };
            const updatedUser = {
              ...user,
              credentials: updated,
            };
            localStorage.setItem("currentUser", JSON.stringify(updatedUser));
            return updated;
          });
        } else {
          alert("Upload failed: " + result.message);
        }
      } catch (err) {
        console.error("Upload error:", err);
        alert("Upload failed due to connection error.");
      }
    }
    event.target.value = "";
  };

  const toggleExpandResident = async (residentId) => {
    const isCurrentlyExpanded = !!expandedResidents[residentId];
    
    setExpandedResidents((prev) => ({
      ...prev,
      [residentId]: !isCurrentlyExpanded,
    }));

    if (!isCurrentlyExpanded && activePage === "registered" && !reviewedResidentIds.includes(residentId)) {
      setReviewedResidentIds((prev) => [...prev, residentId]);
      try {
        await authFetch("/api/resident/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ residentId }),
        });
        fetchResidentStats();
      } catch (err) {
        console.error("Error updating review status:", err);
      }
    }

    if (!isCurrentlyExpanded) {
      try {
        const response = await authFetch(`/api/resident-uploads/${residentId}`);
        const data = await response.json();
        if (data.success) {
          setResidentUploads((prev) => ({
            ...prev,
            [residentId]: data.uploads || [],
          }));
        }
      } catch (error) {
        console.error("Error fetching resident uploads:", error);
      }
    }
  };

  const renderCredentialsTable = (residentId) => {
    const uploads = residentUploads[residentId] || [];
    
    let categories = [
      { key: "birthCertificate", label: "Birth Certificate" },
      { key: "grades", label: "COG / Certificate of Grades" },
      { key: "studentId", label: "Student ID" },
      { key: "residency", label: "Certificate of Residency" }
    ];

    if (activePage === "renewal") {
      categories = [
        { key: "grades", label: "COG / Certificate of Grades" },
        { key: "studentId", label: "Student ID" }
      ];
    }

    return (
      <table className="credentials-table">
        <thead>
          <tr>
            <th>Document Type</th>
            <th>Uploaded File</th>
            <th>Upload Date</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((cat) => {
            const catFiles = uploads.filter((item) => item.type === cat.key);
            if (catFiles.length === 0) {
              return (
                <tr key={cat.key}>
                  <td className="credential-cat-label">{cat.label}</td>
                  <td><span className="no-files">No files uploaded</span></td>
                  <td>—</td>
                </tr>
              );
            }
            return catFiles.map((file, idx) => (
              <tr key={`${cat.key}-${file.id}-${idx}`}>
                {idx === 0 ? (
                  <td className="credential-cat-label" rowSpan={catFiles.length}>
                    {cat.label}
                  </td>
                ) : null}
                <td>
                  <a
                    href={`/api/uploads/${file.filename}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="credential-file-link"
                  >
                    📄 {file.original_name}
                  </a>
                </td>
                <td>{new Date(file.uploaded_at || Date.now()).toLocaleDateString()}</td>
              </tr>
            ));
          })}
        </tbody>
      </table>
    );
  };

  const logout = async () => {
    const logId = localStorage.getItem("currentLogId");
    if (logId) {
      try {
        await authFetch("/api/logout-log", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ logId: Number(logId) }),
        });
      } catch (error) {
        console.error("Error logging out session:", error);
      }
    }
    clearAuthSession();
    navigate("/");
  };

  const handleAccountSave = async () => {
    try {
      const response = await authFetch("/api/account", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          password: accountFormData.password,
          contactNumber: accountFormData.contactNumber,
        }),
      });
      const data = await response.json();
      if (!data.success) {
        alert("Failed to update account: " + (data.message || "Unknown error"));
        return;
      }
      const updatedUser = {
        ...user,
        contact_number: accountFormData.contactNumber,
      };
      setUser(updatedUser);
      localStorage.setItem("currentUser", JSON.stringify(updatedUser));
      setAccountFormData((prev) => ({ ...prev, password: "" }));
      setShowAccountModal(false);
    } catch (error) {
      console.error("Error updating account settings:", error);
      alert("Unable to connect to the server.");
    }
  };

  useEffect(() => {
    const syncOpenHours = async () => {
      try {
        const response = await authFetch("/api/open-hours");
        const data = await response.json();
        if (data.success && data.isOpen) {
          setTimerSeconds(data.remainingSeconds);
          setTimerRunning(true);
          localStorage.setItem("openHoursEndTime", String(data.endTime));
        } else if (data.success && !data.isOpen) {
          setTimerSeconds(0);
          setTimerRunning(false);
          localStorage.removeItem("openHoursEndTime");
        }
      } catch (err) {
        console.error("Error syncing open hours:", err);
      }
    };
    syncOpenHours();
    const intervalId = setInterval(syncOpenHours, 5000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let interval = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            localStorage.removeItem("openHoursEndTime");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning]);

  const handleStartOpenHours = async (hours) => {
    if (hours === 0) {
      localStorage.removeItem("openHoursEndTime");
      setTimerSeconds(0);
      setTimerRunning(false);
      setShowOpenHoursModal(false);
      try {
        await authFetch("/api/open-hours", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hours: 0 }),
        });
      } catch (err) {
        console.error("Error setting closed state on backend:", err);
      }
      return;
    }

    const durationSeconds = hours * 3600;
    const endTime = Date.now() + durationSeconds * 1000;
    localStorage.setItem("openHoursEndTime", String(endTime));
    setTimerSeconds(durationSeconds);
    setTimerRunning(true);
    setShowOpenHoursModal(false);

    try {
      await authFetch("/api/open-hours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
    } catch (err) {
      console.error("Error starting open hours on backend:", err);
    }
  };

  useEffect(() => {
    const syncRenewalHours = async () => {
      try {
        const response = await authFetch("/api/renewal-hours");
        const data = await response.json();
        if (data.success && data.isOpen) {
          setRenewalTimerSeconds(data.remainingSeconds);
          setRenewalTimerRunning(true);
          localStorage.setItem("renewalHoursEndTime", String(data.endTime));
        } else if (data.success && !data.isOpen) {
          setRenewalTimerSeconds(0);
          setRenewalTimerRunning(false);
          localStorage.removeItem("renewalHoursEndTime");
        }
      } catch (err) {
        console.error("Error syncing renewal hours:", err);
      }
    };
    syncRenewalHours();
    const intervalId = setInterval(syncRenewalHours, 3000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let interval = null;
    if (renewalTimerRunning) {
      interval = setInterval(() => {
        setRenewalTimerSeconds((prev) => {
          if (prev <= 1) {
            setRenewalTimerRunning(false);
            localStorage.removeItem("renewalHoursEndTime");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [renewalTimerRunning]);

  const handleStartRenewalHours = async (hours) => {
    if (hours === 0) {
      localStorage.removeItem("renewalHoursEndTime");
      setRenewalTimerSeconds(0);
      setRenewalTimerRunning(false);
      setShowRenewalHoursModal(false);
      try {
        await authFetch("/api/renewal-hours", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hours: 0 }),
        });
      } catch (err) {
        console.error("Error setting renewal closed state on backend:", err);
      }
      return;
    }

    const durationSeconds = hours * 3600;
    const endTime = Date.now() + durationSeconds * 1000;
    localStorage.setItem("renewalHoursEndTime", String(endTime));
    setRenewalTimerSeconds(durationSeconds);
    setRenewalTimerRunning(true);
    setShowRenewalHoursModal(false);

    try {
      await authFetch("/api/renewal-hours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
    } catch (err) {
      console.error("Error starting renewal hours on backend:", err);
    }
  };

  const formatTime = (secs) => {
    if (!secs || secs <= 0) return "00:00:00";
    const h = String(Math.floor(secs / 3600)).padStart(2, "0");
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString; // Return original if invalid
    
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const yy = String(date.getFullYear()).slice(-2);
    
    return `${mm}/${dd}/${yy}`;
  };

  const getColSpan = () => {
    let cols = 7;
    if (activePage === "approved" || activePage === "rejected") {
      cols += 1;
    }
    if (activePage === "registered" || activePage === "approved" || activePage === "hold") {
      cols += 1;
    }
    return cols;
  };

  const formatDuration = (timeIn, timeOut) => {
    if (!timeOut) return "—";
    const start = new Date(timeIn);
    const end = new Date(timeOut);
    const diffMs = end - start;
    if (diffMs <= 0 || isNaN(diffMs)) return "—";

    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins === 0) {
      const secs = Math.floor(diffMs / 1000);
      return `${secs}s`;
    }
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;

    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  if (!user) return null;

  const isResidentApproved = user?.approved === 1;
  const isStaff = user.role === "admin" || user.role === "member";

  const filteredResidentList = residentList.filter((resident) => {
    if (!searchQuery.trim()) {
      if (activePage === "registered") {
        return resident.approved === 0 || resident.approved === false || resident.approved === null || resident.approved === undefined;
      } else if (activePage === "approved") {
        return resident.approved === 1 || resident.approved === true;
      } else if (activePage === "renewal") {
        return (resident.approved === 1 || resident.approved === true) && Number(resident.renewal_uploads_count || 0) > 0;
      } else if (activePage === "rejected") {
        return resident.approved === 2;
      } else if (activePage === "hold") {
        return resident.approved === 3;
      }
      return true;
    }

    const query = searchQuery.toLowerCase().trim();
    const name = (resident.username || resident.fullname || "").toLowerCase();
    const email = (resident.email || "").toLowerCase();
    const contact = (resident.contact_number || "").toLowerCase();
    const age = String(resident.age ?? "");

    let matchesCategory = true;
    if (activePage === "registered") {
      matchesCategory = resident.approved === 0 || resident.approved === false || resident.approved === null || resident.approved === undefined;
    } else if (activePage === "approved") {
      matchesCategory = resident.approved === 1 || resident.approved === true;
    } else if (activePage === "renewal") {
      matchesCategory = (resident.approved === 1 || resident.approved === true) && Number(resident.renewal_uploads_count || 0) > 0;
    } else if (activePage === "rejected") {
      matchesCategory = resident.approved === 2;
    } else if (activePage === "hold") {
      matchesCategory = resident.approved === 3;
    }

    if (!matchesCategory) return false;

    return name.includes(query) || email.includes(query) || contact.includes(query) || age === query || age.includes(query);
  });

  const filteredLogsList = logsList.filter((log) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    const username = (log.username || "").toLowerCase();
    const fullname = (log.fullname || "").toLowerCase();
    const role = (log.role || "").toLowerCase();
    return username.includes(query) || fullname.includes(query) || role.includes(query);
  });

  const filteredActivityLogs = activityLogs.filter((act) => {
    if (activityFilter !== "all" && act.action !== activityFilter) return false;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    const residentName = (act.resident_name || "").toLowerCase();
    const action = (act.action || "").replace("_", " ").toLowerCase();
    const performedBy = (act.performed_by || "").toLowerCase();
    const details = (act.details || "").toLowerCase();
    return (
      residentName.includes(query) ||
      action.includes(query) ||
      performedBy.includes(query) ||
      details.includes(query)
    );
  });

  const getActivityBadgeInfo = (action) => {
    switch (action) {
      case "accepted":
        return { label: "Accepted", className: "accepted" };
      case "rejected":
        return { label: "Rejected", className: "rejected" };
      case "on_hold":
        return { label: "On Hold", className: "on_hold" };
      case "renewed":
        return { label: "Renewed", className: "renewed" };
      default:
        return { label: "Pending", className: "pending" };
    }
  };

  const counts = {
    registered: residentStats.registered,
    approved: residentStats.approved,
    rejected: residentStats.rejected,
    hold: residentStats.hold,
    logs: logsList.filter(log => !log.time_out).length,
    reviewed: residentStats.reviewed,
  };

  let firstCardValue = counts.registered;
  let firstCardLabel = "REGISTERED";
  if (activePage === "approved") {
    firstCardValue = counts.approved;
    firstCardLabel = "APPROVED";
  } else if (activePage === "renewal") {
    firstCardValue = residentList.filter(r => (r.approved === 1 || r.approved === true) && Number(r.renewal_uploads_count || 0) > 0).length;
    firstCardLabel = "RENEWED";
  } else if (activePage === "rejected") {
    firstCardValue = counts.rejected;
    firstCardLabel = "REJECTED";
  } else if (activePage === "hold") {
    firstCardValue = counts.hold;
    firstCardLabel = "ON HOLD";
  } else if (activePage === "logs") {
    firstCardValue = counts.logs;
    firstCardLabel = "ACTIVE";
  } else if (activePage === "requests") {
    firstCardValue = editRequestsList.filter(req => req.status === "pending").length;
    firstCardLabel = "PENDING REQUESTS";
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
                className={residentPage === "renewal" ? "active" : ""}
                onClick={() => setResidentPage("renewal")}
              >
                <img src="/docu.png" className="sidebar-icon sidebar-icon--small" alt="Renewal icon" />
                Renewal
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
              <h2 className={`title-box resident-title-banner ${residentPage}`}>
                {residentPage === "credentials"
                  ? "CREDENTIALS"
                  : residentPage === "renewal"
                  ? "RENEWAL"
                  : residentPage === "disbursement"
                  ? "DISBURSEMENT"
                  : (user.fullname || user.username || "Resident Name")}
                <span 
                  className="menu-icon" 
                  onClick={() => setShowDropdown(!showDropdown)}
                >
                  ⋮
                </span>
              </h2>
              {showDropdown && (
                <div className="title-dropdown">
                  <div className="dropdown-item logout-item" onClick={() => { logout(); setShowDropdown(false); }}>Logout</div>
                  <div className="dropdown-item" onClick={() => { setShowAccountModal(true); setShowDropdown(false); }}>Account</div>
                </div>
              )}
            </div>

            {residentPage === "credentials" ? (
              <div className="resident-credentials-section">
                <div className="credentials-uploads">
                  <div className="upload-item">
                    <label>Birth Certificate</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                      <label className={`upload-action-btn ${credentialUploads.birthCertificate.length >= 1 ? "disabled" : ""}`}>
                        <input 
                          type="file" 
                          disabled={credentialUploads.birthCertificate.length >= 1}
                          onChange={(e) => handleCredentialUpload("birthCertificate", e)} 
                        />
                        {credentialUploads.birthCertificate.length >= 1 ? "File Uploaded" : "Choose file"}
                      </label>
                    </div>
                    {credentialUploads.birthCertificate.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.birthCertificate.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="upload-item">
                    <label>COG / Certificate of Grades</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                      <label className="upload-action-btn">
                        <input type="file" multiple onChange={(e) => handleCredentialUpload("grades", e)} />
                        Choose files
                      </label>
                    </div>
                    {credentialUploads.grades.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.grades.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="upload-item">
                    <label>Student ID</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                      <label className="upload-action-btn">
                        <input type="file" multiple onChange={(e) => handleCredentialUpload("studentId", e)} />
                        Choose files
                      </label>
                    </div>
                    {credentialUploads.studentId.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.studentId.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="upload-item">
                    <label>Certificate of Residency</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                      <label className={`upload-action-btn ${credentialUploads.residency.length >= 1 ? "disabled" : ""}`}>
                        <input 
                          type="file" 
                          disabled={credentialUploads.residency.length >= 1}
                          onChange={(e) => handleCredentialUpload("residency", e)} 
                        />
                        {credentialUploads.residency.length >= 1 ? "File Uploaded" : "Choose file"}
                      </label>
                    </div>
                    {credentialUploads.residency.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.residency.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ) : residentPage === "renewal" ? (
              <div className="resident-credentials-section">
                {(!renewalTimerRunning || renewalTimerSeconds <= 0) && (
                  <div style={{ padding: "12px 20px", background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", borderRadius: "8px", fontWeight: "700", marginBottom: "20px", textAlign: "center" }}>
                    Renewal is currently closed. Office renewal hours are closed.
                  </div>
                )}
                <div className="credentials-uploads">
                  <div className="upload-item">
                    <label>COG / Certificate of Grades</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                    <label className={`upload-action-btn ${(!renewalTimerRunning || renewalTimerSeconds <= 0) ? "disabled" : ""}`}>
                        <input 
                          type="file" 
                          multiple 
                          disabled={!renewalTimerRunning || renewalTimerSeconds <= 0}
                          onChange={(e) => handleCredentialUpload("grades", e)} 
                        />
                        Choose files
                      </label>
                    </div>
                    {credentialUploads.grades.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.grades.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="upload-item">
                    <label>Student ID</label>
                    <div className="upload-box">
                      <span className="upload-icon">📄</span>
                      <label className={`upload-action-btn ${(!renewalTimerRunning || renewalTimerSeconds <= 0) ? "disabled" : ""}`}>
                        <input 
                          type="file" 
                          multiple 
                          disabled={!renewalTimerRunning || renewalTimerSeconds <= 0}
                          onChange={(e) => handleCredentialUpload("studentId", e)} 
                        />
                        Choose files
                      </label>
                    </div>
                    {credentialUploads.studentId.length > 0 && (
                      <ul className="uploaded-file-list">
                        {credentialUploads.studentId.map((file, index) => (
                          <li key={`${file.name}-${index}`}>
                            <span>{file.name}</span>
                            <small>{file.size}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ) : residentPage === "profile" ? (
              <div className="resident-profile-section">
                {isResidentApproved ? (
                  <div className="resident-profile-card">
                    <div className="approval-banner">APPROVED</div>
                    <div style={{ display: "flex", gap: "40px", alignItems: "flex-start", width: "100%" }}>
                      <div 
                        className="profile-left-side" 
                        style={{ position: "relative" }}
                      >
                        <div 
                          className="resident-avatar" 
                          onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                          style={{ cursor: "pointer" }}
                          title="Click to manage photo"
                        >
                          {profileImage ? (
                            <img src={profileImage} alt="Resident profile" />
                          ) : (
                            <div className="avatar-placeholder">PHOTO</div>
                          )}
                        </div>
                        {showAvatarMenu && (
                          <div className="avatar-menu">
                            <div className="avatar-menu-item" onClick={() => {
                              document.getElementById(`avatar-file-input-${user.role}`).click();
                              setShowAvatarMenu(false);
                            }}>
                              {profileImage ? "Change" : "Upload Picture"}
                            </div>
                            {profileImage && (
                              <div className="avatar-menu-item delete" onClick={() => {
                                handleDeleteProfileImage();
                                setShowAvatarMenu(false);
                              }}>
                                Delete
                              </div>
                            )}
                          </div>
                        )}
                        <input 
                          type="file" 
                          id={`avatar-file-input-${user.role}`}
                          accept="image/*" 
                          onChange={(e) => {
                            handleProfileImageChange(e);
                            setShowAvatarMenu(false);
                          }}
                          style={{ display: "none" }} 
                        />
                      </div>

                      <div className="profile-right-side">
                        <h3 className="profile-name">{user.fullname || user.username || "Resident Name"}</h3>
                        <div className="resident-profile-details">
                          <div className="profile-detail-row">
                            <span>Age</span>
                            <strong>{profileData.age || "—"}</strong>
                          </div>
                          <div className="profile-detail-row">
                            <span>Gender</span>
                            <strong>{profileData.gender || "—"}</strong>
                          </div>
                          <div className="profile-detail-row">
                            <span>Current School</span>
                            <strong>{profileData.school || "—"}</strong>
                          </div>
                          <div className="profile-detail-row">
                            <span>Address</span>
                            <strong>{profileData.address || user?.address || "—"}</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="resident-profile-placeholder">
                    <p className="profile-empty">EMPTY</p>
                    <p>Profile information will appear after admin or member approval.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="resident-disbursement-section">
                {loadingResidentAnnouncements ? (
                  <div className="announcement-loading">Loading announcements...</div>
                ) : residentAnnouncements.length === 0 ? (
                  <div className="announcement-empty">
                    <span className="empty-ann-icon">📢</span>
                    <p>No active announcements posted by the admin at this time.</p>
                  </div>
                ) : (
                  <div className="announcements-feed">
                    {residentAnnouncements.map((ann) => (
                      <div className="announcement-card-item" key={`ann-${ann.id}`}>
                        <div className="announcement-card-header">
                          <h4 className="announcement-card-title">{ann.title}</h4>
                          <span className="announcement-card-date">
                            {new Date(ann.created_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <div className="announcement-card-body">
                          <p>{ann.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
                  className={(activePage === "renewal" ? "active " : "") + "renewal"}
                  onClick={() => setActivePage("renewal")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Renewal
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
                  className={(activePage === "profile" ? "active " : "") + "profile"}
                  onClick={() => setActivePage("profile")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  My Profile
                </li>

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
                  className={(activePage === "renewal" ? "active " : "") + "renewal"}
                  onClick={() => setActivePage("renewal")}
                >
                  <img src="/person.png" className="sidebar-icon" alt="icon" />
                  Renewal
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

            {user.role === "admin" && (
              <li 
                className={(activePage === "announcement" ? "active " : "") + "announcement"}
                onClick={() => setActivePage("announcement")}
              >
                <img src="/docu.png" className="sidebar-icon" alt="icon" />
                Announcement
              </li>
            )}

            <li 
              className={(activePage === "logs" ? "active " : "") + "sklogs"}
              onClick={() => setActivePage("logs")}
            >
              <img src="/docu.png" className="sidebar-icon" alt="icon" />
              SK Logs
            </li>

            {user.role === "admin" && (
              <li 
                className={(activePage === "requests" ? "active " : "") + "requests"}
                onClick={() => setActivePage("requests")}
              >
                <img src="/docu.png" className="sidebar-icon" alt="icon" />
                Request
              </li>
            )}
          </ul>
        </div>

        <div className="content">
          {isStaff && (
            <div className="admin-header-bar">
              <div className="header-left">
                <div 
                  className="notification-bell-container"
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    if (!showNotifications) {
                      const now = Date.now();
                      setLastNotificationReadTime(now);
                      localStorage.setItem("lastNotificationReadTime", String(now));
                    }
                  }}
                >
                  <img src="/notification.png" className="bell-icon-img" alt="notification" />
                  <span className="notification-badge">
                    {notifications.filter(n => new Date(n.uploaded_at).getTime() > lastNotificationReadTime).length}
                  </span>
                  {showNotifications && (
                    <div className="notifications-dropdown" onClick={(e) => e.stopPropagation()}>
                      <div className="notif-header">Notifications</div>
                      <div className="notif-body">
                        {notifications.length === 0 ? (
                          <div className="notif-empty">No upload notifications</div>
                        ) : (
                          notifications.map((notif) => (
                            <div className="notif-item" key={`${notif.notification_type || 'upload'}-${notif.id}`}>
                              {notif.notification_type === 'edit_request' ? (
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                                  <div style={{ flex: 1 }}>
                                    <div className="notif-item-title">
                                      <strong>{notif.username}</strong> requested Edit Permission
                                    </div>
                                    <div className="notif-item-detail" style={{ color: notif.category === 'approved' ? '#22c55e' : '#fbbf24', fontWeight: 'bold' }}>
                                      Status: {notif.category.toUpperCase()}
                                    </div>
                                    <div className="notif-item-time">
                                      {new Date(notif.uploaded_at).toLocaleString()}
                                    </div>
                                  </div>
                                  {notif.category === 'pending' && user.role === 'admin' && (
                                    <button 
                                      className="agree-request-btn"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        await handleApproveEditRequest(notif.id);
                                      }}
                                    >
                                      AGREE
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="notif-item-title">
                                    <strong>{notif.username}</strong> uploaded credentials
                                  </div>
                                  <div className="notif-item-detail">
                                    {notif.category === "birthCertificate" ? "Birth Certificate" :
                                     notif.category === "grades" ? "COG / Certificate of Grades" :
                                     notif.category === "studentId" ? "Student ID" :
                                     notif.category === "residency" ? "Certificate of Residency" : notif.category}: {notif.original_name || notif.details}
                                  </div>
                                  <div className="notif-item-time">
                                    {new Date(notif.uploaded_at).toLocaleString()}
                                  </div>
                                </>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="header-right" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {showSearchInput && (
                  <input
                    type="text"
                    className="search-input-expanded"
                    placeholder="Search name, age, email, contact..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus
                  />
                )}
                <img 
                  src="/search.png" 
                  className="search-icon-btn" 
                  alt="search"
                  onClick={() => setShowSearchInput(!showSearchInput)}
                />
              </div>
            </div>
          )}

          
          <div className="title-wrapper">
            <h2 className={`title-box ${activePage}`}>
              {activePage === "logs" 
                ? "SK LOGS" 
                : activePage === "announcement"
                ? "ANNOUNCEMENT"
                : activePage === "hold" 
                ? "ON HOLD APPLICANTS" 
                : activePage === "profile"
                ? "MY PROFILE"
                : activePage === "requests"
                ? "EDIT PERMISSION REQUESTS"
                : activePage === "renewal"
                ? "RENEWED APPLICANTS"
                : `${activePage.toUpperCase()} APPLICANTS`}
              <span 
                className="menu-icon" 
                onClick={() => setShowDropdown(!showDropdown)}
              >
                ⋮
              </span>
            </h2>
            {showDropdown && (
              <div className="title-dropdown">
                {isStaff && (
                  <div 
                    className="dropdown-item" 
                    onClick={() => { setActivePage("hold"); setShowDropdown(false); }}
                  >
                    On Hold
                  </div>
                )}
                {user.role === "admin" && (
                  <div 
                    className="dropdown-item" 
                    onClick={async () => {
                      setShowDropdown(false);
                      if (window.confirm("Are you sure you want to clear the reviews? This will reset the Reviewed Number.")) {
                        try {
                          await authFetch("/api/resident/reset-reviewed", { method: "POST" });
                          setReviewedResidentIds([]);
                          fetchResidentStats();
                        } catch (err) {
                          console.error("Error resetting applicants:", err);
                        }
                      }
                    }}
                  >
                    Clear Review
                  </div>
                )}
                {user.role === "admin" && (
                  <div 
                    className="dropdown-item" 
                    onClick={async () => {
                      setShowDropdown(false);
                      if (window.confirm("Are you sure you want to clear active sessions? This will reset all active sessions (admins, members, and residents) in the SK Logs.")) {
                        try {
                          const response = await authFetch("/api/sk-logs/clear-active", { method: "POST" });
                          const data = await response.json();
                          if (data.success) {
                            fetchSkLogs();
                          } else {
                            alert("Failed to clear active sessions: " + data.message);
                          }
                        } catch (err) {
                          console.error("Error clearing active sessions:", err);
                        }
                      }
                    }}
                  >
                    Clear Active
                  </div>
                )}
                {user.role === "admin" && (
                  <div 
                    className="dropdown-item" 
                    onClick={async () => {
                      setShowDropdown(false);
                      if (window.confirm("Are you sure you want to clear ALL SK logs? This will delete all log records permanently.")) {
                        try {
                          let response = await authFetch("/api/sk-logs/clear-all", { method: "POST" });
                          if (!response.ok) {
                            response = await authFetch("/api/sk-logs/clear-active", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ all: true }),
                            });
                          }
                          const contentType = response.headers.get("content-type");
                          if (contentType && contentType.includes("application/json")) {
                            const data = await response.json();
                            if (data.success) {
                              setLogsList([]);
                              fetchSkLogs();
                            } else {
                              alert("Failed to clear all logs: " + (data.message || "Unknown server error"));
                            }
                          } else {
                            setLogsList([]);
                            fetchSkLogs();
                          }
                        } catch (err) {
                          console.error("Error clearing all logs:", err);
                          setLogsList([]);
                          fetchSkLogs();
                        }
                      }
                    }}
                  >
                    Clear All
                  </div>
                )}
                {user.role === "admin" && (
                  <div 
                    className="dropdown-item" 
                    onClick={() => {
                      setShowDropdown(false);
                      setShowCreateAccountModal(true);
                    }}
                  >
                    Create Account
                  </div>
                )}
                {user.role === "member" && (
                  <div 
                    className="dropdown-item" 
                    onClick={() => { 
                      setShowDropdown(false);
                      setShowEditPermissionModal(true);
                    }}
                  >
                    Request Edit
                  </div>
                )}
                <div className="dropdown-item logout-item" onClick={() => { logout(); setShowDropdown(false); }}>Logout</div>
              </div>
            )}
          </div>

          
          {activePage !== "profile" && activePage !== "announcement" && (
            <div className="cards">
              <div className={`card ${activePage}-card`}>
                <h3>{firstCardValue}</h3>
                <p className={`${activePage}-label`}>{firstCardLabel}</p>
              </div>

              <div 
                className="card open-hours-card"
                style={{ cursor: user.role === "admin" ? "pointer" : "default", userSelect: "none" }}
                onClick={() => {
                  if (user.role !== "admin") return;
                  if (activePage === "renewal") {
                    setShowRenewalHoursModal(true);
                  } else {
                    setShowOpenHoursModal(true);
                  }
                }}
              >
                <h3 style={{ color: (activePage === "renewal" ? (renewalTimerRunning && renewalTimerSeconds > 0) : (timerRunning && timerSeconds > 0)) ? "#22c55e" : "#ef4444" }}>
                  {formatTime(activePage === "renewal" ? renewalTimerSeconds : timerSeconds)}
                </h3>
                <p className="open-hours-label" style={{ color: (activePage === "renewal" ? (renewalTimerRunning && renewalTimerSeconds > 0) : (timerRunning && timerSeconds > 0)) ? "#16a34a" : "#ef4444", fontWeight: "bold" }}>
                  {(activePage === "renewal" ? (renewalTimerRunning && renewalTimerSeconds > 0) : (timerRunning && timerSeconds > 0))
                    ? (activePage === "renewal" ? "RENEWAL OPEN HOURS" : "OPEN HOURS")
                    : "Closed"}
                </p>
              </div>

              <div className="card reviewed-card">
                <h3 style={{ color: "#9acd32" }}>{counts.reviewed}</h3>
                <p className="reviewed-label">REVIEWED</p>
              </div>
            </div>
          )}

          
          {activePage === "profile" ? (
            <div className="resident-profile-section">
              <div className="resident-profile-card">
                <div style={{ display: "flex", gap: "40px", alignItems: "flex-start", width: "100%" }}>
                  <div 
                    className="profile-left-side" 
                    style={{ position: "relative" }}
                  >
                    <div 
                      className="resident-avatar" 
                      onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                      style={{ cursor: "pointer" }}
                      title="Click to manage photo"
                    >
                      {profileImage ? (
                        <img src={profileImage} alt="Profile" />
                      ) : (
                        <div className="avatar-placeholder">PHOTO</div>
                      )}
                    </div>
                    {showAvatarMenu && (
                      <div className="avatar-menu">
                        <div className="avatar-menu-item" onClick={() => {
                          document.getElementById(`avatar-file-input-${user.role}`).click();
                          setShowAvatarMenu(false);
                        }}>
                          {profileImage ? "Change" : "Upload Picture"}
                        </div>
                        {profileImage && (
                          <div className="avatar-menu-item delete" onClick={() => {
                            handleDeleteProfileImage();
                            setShowAvatarMenu(false);
                          }}>
                            Delete
                          </div>
                        )}
                      </div>
                    )}
                    <input 
                      type="file" 
                      id={`avatar-file-input-${user.role}`}
                      accept="image/*" 
                      onChange={(e) => {
                        handleProfileImageChange(e);
                        setShowAvatarMenu(false);
                      }}
                      style={{ display: "none" }} 
                    />
                  </div>

                  <div className="profile-right-side">
                    <h3 className="profile-name">{user.username || "Member Name"}</h3>
                    <div className="resident-profile-details">
                      <div className="profile-detail-row">
                        <span>Role</span>
                        <strong>{user.role.toUpperCase()}</strong>
                      </div>
                      <div className="profile-detail-row">
                        <span>Email</span>
                        <strong>{user.email || "—"}</strong>
                      </div>
                      <div className="profile-detail-row">
                        <span>Contact Number</span>
                        <strong>{user.contact_number || "—"}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {user.role === "member" && (
                <div className="member-logs-container" style={{ marginTop: "30px" }}>
                  <h3 style={{ fontSize: "20px", fontWeight: "bold", color: "#1e293b", marginBottom: "16px" }}>Login History</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>Time In</th>
                        <th>Time Out</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsList.filter(log => log.username === user.username).length > 0 ? (
                        logsList.filter(log => log.username === user.username).map((log) => (
                          <tr key={`member-log-${log.id}`}>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {new Date(log.time_in).toLocaleString()}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {log.time_out ? new Date(log.time_out).toLocaleString() : "Active Session"}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {formatDuration(log.time_in, log.time_out)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} style={{ textAlign: "center" }}>No logs recorded.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : activePage === "requests" ? (
            <table>
              <thead>
                <tr>
                  <th>Member Name</th>
                  <th>Status</th>
                  <th>Date Requested</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {editRequestsList.length > 0 ? (
                  editRequestsList.map((reqItem) => (
                    <tr key={`req-${reqItem.id}`}>
                      <td className="resident-name-cell resident-cell-large" style={{ textAlign: "center" }}>
                        {reqItem.username}
                      </td>
                      <td className="resident-cell-large" style={{ textAlign: "center" }}>
                        <span className={`status-badge ${reqItem.status}`}>
                          {reqItem.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="resident-cell-large" style={{ textAlign: "center" }}>
                        {new Date(reqItem.created_at).toLocaleString()}
                      </td>
                      <td className="resident-cell-large" style={{ textAlign: "center" }}>
                        {reqItem.status === "pending" ? (
                          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                            <button 
                              className="action-btn-approve" 
                              onClick={() => handleApproveEditRequest(reqItem.id)}
                            >
                              Agree
                            </button>
                            <button 
                              className="action-btn-reject" 
                              onClick={async () => {
                                if (window.confirm("Are you sure you want to reject this request?")) {
                                  try {
                                    const response = await authFetch("/api/edit-requests/reject", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ requestId: reqItem.id }),
                                    });
                                    const data = await response.json();
                                    if (data.success) {
                                      fetchAllEditRequests();
                                      fetchNotifications();
                                    } else {
                                      alert("Failed to reject request: " + data.message);
                                    }
                                  } catch (error) {
                                    console.error("Error rejecting request:", error);
                                  }
                                }
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center" }}>No edit requests recorded.</td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : activePage === "announcement" ? (
            <div className="admin-announcement-container">
              <div className="announcement-panel">
                <h3 className="announcement-panel-title">Post New Announcement</h3>
                <form onSubmit={handlePostAnnouncement} className="announcement-form">
                  <div className="announcement-form-group">
                    <label htmlFor="announcement-title">Subject / Title</label>
                    <input
                      id="announcement-title"
                      type="text"
                      placeholder="Enter announcement title..."
                      value={announcementTitle}
                      onChange={(e) => setAnnouncementTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="announcement-form-group">
                    <label htmlFor="announcement-message">Message</label>
                    <textarea
                      id="announcement-message"
                      placeholder="Write announcement body here..."
                      value={announcementMessage}
                      onChange={(e) => setAnnouncementMessage(e.target.value)}
                      required
                      rows={4}
                    />
                  </div>
                  <div className="announcement-row">
                    <div className="announcement-form-group">
                      <label>Target Audience</label>
                      <div className="announcement-radio-group">
                        <label className="announcement-radio-label">
                          <input
                            type="radio"
                            name="targetAudience"
                            value="all"
                            checked={announcementTarget === "all"}
                            onChange={() => setAnnouncementTarget("all")}
                          />
                          All Residents
                        </label>
                        <label className="announcement-radio-label">
                          <input
                            type="radio"
                            name="targetAudience"
                            value="approved"
                            checked={announcementTarget === "approved"}
                            onChange={() => setAnnouncementTarget("approved")}
                          />
                          Approved Applicants Only
                        </label>
                      </div>
                    </div>
                    <div className="announcement-form-group">
                      <label>Send Via</label>
                      <div className="announcement-checkbox-group">
                        <label className="announcement-checkbox-label">
                          <input
                            type="checkbox"
                            checked={announcementSendEmail}
                            onChange={(e) => setAnnouncementSendEmail(e.target.checked)}
                          />
                          Email
                        </label>
                        <label className="announcement-checkbox-label">
                          <input
                            type="checkbox"
                            checked={announcementSendDisbursement}
                            onChange={(e) => setAnnouncementSendDisbursement(e.target.checked)}
                          />
                          Disbursement Board
                        </label>
                      </div>
                    </div>
                  </div>
                  {announcementStatus && (
                    <div className={`announcement-status-message ${announcementStatus.type}`}>
                      {announcementStatus.text}
                    </div>
                  )}
                  <button type="submit" className="announcement-submit-btn" disabled={submittingAnnouncement}>
                    {submittingAnnouncement ? "Posting..." : "Post Announcement"}
                  </button>
                </form>
              </div>

              <div className="announcement-list-panel">
                <h3 className="announcement-panel-title">Posted Announcements</h3>
                {loadingAllAnnouncements ? (
                  <div className="announcement-loading">Loading announcements...</div>
                ) : allAnnouncements.length === 0 ? (
                  <div className="announcement-empty">No announcements posted yet.</div>
                ) : (
                  <div className="admin-announcements-table-wrapper">
                    <table className="admin-announcements-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Title</th>
                          <th>Send Method</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allAnnouncements.map((ann) => (
                          <tr key={`ann-row-${ann.id}`}>
                            <td>
                              {new Date(ann.created_at).toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric'
                              })}
                            </td>
                            <td style={{ fontWeight: 'bold', textAlign: 'left' }}>{ann.title}</td>
                            <td>
                              <span className="method-text" style={{ fontSize: '14px', fontWeight: '700' }}>
                                {ann.sending_method.toUpperCase()}
                              </span>
                            </td>
                            <td>
                              <button
                                className="ann-delete-btn"
                                onClick={() => handleDeleteAnnouncement(ann.id)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activePage === "logs" ? (
            <div className="sk-logs-section">
              <div className="sk-logs-toolbar">
                <div className="sk-logs-tabs">
                  <button
                    type="button"
                    className={`sk-logs-tab-btn ${logsSubTab === "sessions" ? "active" : ""}`}
                    onClick={() => setLogsSubTab("sessions")}
                  >
                    Login / Logout Logs
                    <span className="sk-logs-tab-count">{logsList.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`sk-logs-tab-btn ${logsSubTab === "activities" ? "active" : ""}`}
                    onClick={() => setLogsSubTab("activities")}
                  >
                    Activity Logs
                    <span className="sk-logs-tab-count">{activityLogs.length}</span>
                  </button>
                </div>

                {logsSubTab === "activities" && (
                  <div className="sk-activity-controls">
                    <div className="sk-activity-filters">
                      {[
                        { key: "all", label: "All", count: activityLogs.length },
                        { key: "accepted", label: "Accepted", count: activityLogs.filter((a) => a.action === "accepted").length },
                        { key: "rejected", label: "Rejected", count: activityLogs.filter((a) => a.action === "rejected").length },
                        { key: "on_hold", label: "On Hold", count: activityLogs.filter((a) => a.action === "on_hold").length },
                        { key: "renewed", label: "Renewed", count: activityLogs.filter((a) => a.action === "renewed").length },
                      ].map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          className={`activity-filter-pill ${f.key} ${activityFilter === f.key ? "active" : ""}`}
                          onClick={() => setActivityFilter(f.key)}
                        >
                          {f.label} ({f.count})
                        </button>
                      ))}
                    </div>

                    {user.role === "admin" && activityLogs.length > 0 && (
                      <button
                        type="button"
                        className="clear-activities-btn"
                        onClick={async () => {
                          if (window.confirm("Are you sure you want to clear all activity logs? This cannot be undone.")) {
                            try {
                              const response = await authFetch("/api/activity-logs/clear", { method: "POST" });
                              const data = await response.json();
                              if (data.success) {
                                setActivityLogs([]);
                              } else {
                                alert("Failed to clear activity logs: " + (data.message || "Unknown error"));
                              }
                            } catch (err) {
                              console.error("Error clearing activity logs:", err);
                            }
                          }
                        }}
                      >
                        Clear Activities
                      </button>
                    )}
                  </div>
                )}
              </div>

              {logsSubTab === "sessions" ? (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Time In</th>
                      <th>Time Out</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogsList.length > 0 ? (
                      filteredLogsList.map((log) => {
                        let resolvedRole = (log.role || "").trim().toLowerCase();
                        if (!resolvedRole) {
                          if (user && (log.user_id === user.id || log.username === user.username)) {
                            resolvedRole = (user.role || "").toLowerCase();
                          } else if (residentList.some((r) => r.id === log.user_id || r.username === log.username)) {
                            resolvedRole = "resident";
                          }
                        }
                        const roleKey = resolvedRole || "unknown";
                        const roleLabel = resolvedRole
                          ? resolvedRole.charAt(0).toUpperCase() + resolvedRole.slice(1)
                          : "—";
                        return (
                          <tr key={`log-${log.id}`}>
                            <td className="resident-name-cell resident-cell-large" style={{ textAlign: "center" }}>
                              {log.fullname || log.username}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              <span className={`role-badge ${roleKey}`}>
                                {roleLabel}
                              </span>
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {new Date(log.time_in).toLocaleString()}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {log.time_out ? new Date(log.time_out).toLocaleString() : "Active Session"}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {formatDuration(log.time_in, log.time_out)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center" }}>No logs recorded.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Resident</th>
                      <th>Activity</th>
                      <th>Performed By</th>
                      <th>Details</th>
                      <th>Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredActivityLogs.length > 0 ? (
                      filteredActivityLogs.map((act) => {
                        const badge = getActivityBadgeInfo(act.action);
                        const actorRole = (act.performed_by_role || "").toLowerCase();
                        return (
                          <tr key={`activity-${act.id}`}>
                            <td className="resident-name-cell resident-cell-large" style={{ textAlign: "center" }}>
                              {act.resident_name || "—"}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              <span className={`activity-badge ${badge.className}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {act.performed_by || "System"}
                              {actorRole && (
                                <span className={`role-badge ${actorRole}`} style={{ marginLeft: "8px", fontSize: "11px", padding: "3px 8px" }}>
                                  {actorRole}
                                </span>
                              )}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {act.details || "—"}
                            </td>
                            <td className="resident-cell-large" style={{ textAlign: "center" }}>
                              {new Date(act.created_at).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center" }}>No activities recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Age</th>
                  <th>Date of Birth</th>
                  <th>Contact Number</th>
                  <th>Gender</th>
                  <th>Current School</th>
                  {activePage === "approved" && <th>Date Approved</th>}
                  {activePage === "renewal" && <th>Date Renewed</th>}
                  {activePage === "rejected" && <th>Date Rejected</th>}
                  {isStaff && (activePage === "registered" || activePage === "approved" || activePage === "renewal" || activePage === "hold") && <th></th>}
                </tr>
              </thead>
              <tbody>
                {filteredResidentList.length > 0 ? (
                  filteredResidentList.map((resident, index) => (
                    <React.Fragment key={`${resident.username || "resident"}-${index}`}>
                      <tr>
                        <td className="resident-name-cell resident-cell-large">
                          <div 
                            className="resident-name-clickable"
                            onClick={() => toggleExpandResident(resident.id)}
                          >
                            {resident.fullname || resident.username || "—"}
                            <span className={`expand-arrow ${expandedResidents[resident.id] ? "expanded" : ""}`}>▾</span>
                          </div>
                        </td>
                        <td className="resident-cell-large">{resident.email || "—"}</td>
                        <td className="resident-cell-large">{resident.age ?? "—"}</td>
                        <td className="resident-cell-large">{formatDate(resident.birthdate)}</td>
                        <td className="resident-cell-large">{resident.contact_number || "—"}</td>
                        <td className="resident-cell-large">{resident.gender || "—"}</td>
                        <td className="resident-cell-large">{resident.school || "—"}</td>
                        {activePage === "approved" && (
                          <td className="resident-cell-large">{formatDate(resident.approved_at)}</td>
                        )}
                        {activePage === "renewal" && (
                          <td className="resident-cell-large">{formatDate(resident.approved_at)}</td>
                        )}
                        {activePage === "rejected" && (
                          <td className="resident-cell-large">{formatDate(resident.rejected_at)}</td>
                        )}
                        {isStaff && (activePage === "registered" || activePage === "hold") && (
                          <td>
                            <select
                              className="status-dropdown"
                              value={resident.approved ?? 0}
                              onChange={(e) => handleStatusChange(resident.id, Number(e.target.value))}
                            >
                              <option value={0}>Pending</option>
                              <option value={1}>Approved</option>
                              <option value={2}>Rejected</option>
                              <option value={3}>Hold</option>
                            </select>
                          </td>
                        )}
                        {isStaff && (activePage === "approved" || activePage === "renewal") && (
                          <td style={{ position: "relative", zIndex: activeActionMenuResidentId === resident.id ? 99999 : 1 }}>
                            <div 
                              className="action-menu-trigger"
                              onClick={() => {
                                setActiveActionMenuResidentId(
                                  activeActionMenuResidentId === resident.id ? null : resident.id
                                );
                              }}
                              style={{ cursor: "pointer", fontSize: "24px", fontWeight: "bold", userSelect: "none" }}
                            >
                              ⋮
                            </div>
                            {activeActionMenuResidentId === resident.id && (
                              <div className="action-menu-dropdown">
                                <div 
                                  className="action-menu-item approve" 
                                  onClick={() => {
                                    handleStatusChange(resident.id, 1);
                                    setActiveActionMenuResidentId(null);
                                  }}
                                >
                                  Approve
                                </div>
                                <div 
                                  className="action-menu-item reject" 
                                  onClick={() => {
                                    handleStatusChange(resident.id, 2);
                                    setActiveActionMenuResidentId(null);
                                  }}
                                >
                                  Reject
                                </div>
                                <div 
                                  className="action-menu-item hold" 
                                  onClick={() => {
                                    handleStatusChange(resident.id, 3);
                                    setActiveActionMenuResidentId(null);
                                  }}
                                >
                                  Hold
                                </div>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                      {expandedResidents[resident.id] && (
                        <tr className="credentials-expand-row">
                          <td colSpan={getColSpan()}>
                            <div className="resident-credentials-dropdown">
                              {renderCredentialsTable(resident.id)}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <tr>
                    <td colSpan={isStaff && (activePage === "registered" || activePage === "approved" || activePage === "hold") ? 6 : 5}>No resident applicants found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

        </div>
      </div>
      )}

      {showAccountModal && user.role === "resident" && (
        <div className="modal-overlay" onClick={() => setShowAccountModal(false)}>
          <div className="account-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Account Settings</h3>
              <button className="modal-close" onClick={() => setShowAccountModal(false)}>×</button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep current password"
                  value={accountFormData.password}
                  onChange={(e) => setAccountFormData({ ...accountFormData, password: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Contact Number</label>
                <input
                  type="tel"
                  value={accountFormData.contactNumber}
                  onChange={(e) => setAccountFormData({ ...accountFormData, contactNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setShowAccountModal(false)}>Cancel</button>
              <button className="btn-save" onClick={handleAccountSave}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {showEditPermissionModal && (
        <div className="permission-modal-overlay">
          <div className="permission-modal">
            {editRequestStatus === "approved" ? (
              <div className="granted-content">
                <div className="granted-icon">✔️</div>
                <h2>Access Granted</h2>
                <p>You now have permission to approve, reject, and hold residents.</p>
              </div>
            ) : (
              <div className="request-content">
                <h2>Request Permission to Admin</h2>
                <p>Members must obtain permission to approve, reject, and hold residents.</p>
                {editRequestStatus === "pending" ? (
                  <div className="request-pending">
                    <div className="spinner"></div>
                    <p>Request Pending... Waiting for Admin approval.</p>
                  </div>
                ) : (
                  <button 
                    className="request-btn"
                    onClick={handleSubmitEditRequest}
                  >
                    REQUEST
                  </button>
                )}
                <button 
                  className="close-modal-btn"
                  onClick={() => setShowEditPermissionModal(false)}
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showOpenHoursModal && (
        <div className="permission-modal-overlay" onClick={() => setShowOpenHoursModal(false)}>
          <div className="open-hours-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Open till when?</h3>
            <div className="open-hours-options">
              <button className="option-btn" onClick={() => handleStartOpenHours(2)}>2 hours</button>
              <button className="option-btn" onClick={() => handleStartOpenHours(6)}>6 hours</button>
              <button className="option-btn" onClick={() => handleStartOpenHours(8)}>8 hours</button>
              <button className="option-btn" onClick={() => handleStartOpenHours(12)}>12 hours</button>
              <button className="option-btn" onClick={() => handleStartOpenHours(24)}>24 hours</button>
              <button className="option-btn option-btn-close" onClick={() => handleStartOpenHours(0)}>CLOSED</button>
            </div>
            <button className="cancel-modal-btn" onClick={() => setShowOpenHoursModal(false)}>Cancel</button>
          </div>
        </div>
      )}

      {showRenewalHoursModal && (
        <div className="permission-modal-overlay" onClick={() => setShowRenewalHoursModal(false)}>
          <div className="open-hours-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Renewal Open till when?</h3>
            <div className="open-hours-options">
              <button className="option-btn" onClick={() => handleStartRenewalHours(2)}>2 hours</button>
              <button className="option-btn" onClick={() => handleStartRenewalHours(6)}>6 hours</button>
              <button className="option-btn" onClick={() => handleStartRenewalHours(8)}>8 hours</button>
              <button className="option-btn" onClick={() => handleStartRenewalHours(12)}>12 hours</button>
              <button className="option-btn" onClick={() => handleStartRenewalHours(24)}>24 hours</button>
              <button className="option-btn option-btn-close" onClick={() => handleStartRenewalHours(0)}>CLOSED</button>
            </div>
            <button className="cancel-modal-btn" onClick={() => setShowRenewalHoursModal(false)}>Cancel</button>
          </div>
        </div>
      )}

      {showCreateAccountModal && (
        <div className="permission-modal-overlay" onClick={() => setShowCreateAccountModal(false)}>
          <div className="account-modal create-account-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Member Account</h3>
              <button className="modal-close" onClick={() => setShowCreateAccountModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateAccountSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Name</label>
                  <input
                    type="text"
                    placeholder="Enter full name"
                    value={createAccountData.fullname}
                    onChange={(e) => setCreateAccountData({ ...createAccountData, fullname: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Username</label>
                  <input
                    type="text"
                    placeholder="Enter username"
                    value={createAccountData.username}
                    onChange={(e) => setCreateAccountData({ ...createAccountData, username: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    placeholder="Enter password"
                    value={createAccountData.password}
                    onChange={(e) => setCreateAccountData({ ...createAccountData, password: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setShowCreateAccountModal(false)}>Cancel</button>
                <button type="submit" className="btn-save" disabled={createAccountLoading}>
                  {createAccountLoading ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;