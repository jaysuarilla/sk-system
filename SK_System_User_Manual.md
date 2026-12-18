# Sangguniang Kabataan (SK) Management System — User Manual

*1920 Visayan Ave. Corner Mindoro Street, Sampaloc, Manila*


| Document Details | Information |
| --- | --- |
| **System Name** | Sangguniang Kabataan (SK) Management System |
| **Document Version** | Version 1.0 (Updated with Live Auto-Refresh & Activity Logs) |
| **Target Audience** | SK Administrators, SK Members (Staff), and Resident Youth Applicants |
| **System Architecture** | React + Vite Web Frontend, Node.js/Express API, MySQL Database |
| **Supported Devices** | Web Browsers on Windows, macOS, Linux, Tablets, and Smartphones |


> **HOW TO USE THIS MANUAL**: Use the Table of Contents below to jump straight to your role (**Resident Applicant**, **SK Administrator**, or **SK Member**). Technical installation and troubleshooting instructions are included in Sections 7 and 8.


---

TABLE OF CONTENTS


| Section | Title | Who Should Read It |
| --- | --- | --- |
| **Section 1** | System Overview & Key Features | All Users |
| **Section 2** | Getting Started & Logging In | All Users |
| **Section 3** | Resident (Youth Applicant) Guide | Residents / Applicants |
| **Section 4** | SK Administrator Guide | SK Administrators |
| **Section 5** | SK Member (Staff) Guide | SK Members |
| **Section 6** | Roles & Permissions Quick Reference Matrix | Admins & Members |
| **Section 7** | System Setup & Running Locally (Technical Guide) | IT / System Operators |
| **Section 8** | Troubleshooting & Frequently Asked Questions | All Users |


---


## 1. System Overview & Key Features

The **Sangguniang Kabataan (SK) Management System** is a web-based portal built for managing youth applicant registrations, credential submissions, scholarship/program renewals, applicant approvals, community announcements, and staff accountability logs.


### 1.1 Core Capabilities

- **Role-Based Portals**: Dedicated dashboards for **Administrators**, **SK Members**, and **Resident Applicants**.
- **Controlled Office & Renewal Hours**: Admins control countdown timers for **Open Hours** (resident login & registration) and **Renewal Open Hours** (renewal document uploads).
- **Digital Document Management**: Residents upload Birth Certificates, Certificates of Grades (COG), Student IDs, and Certificates of Residency directly to the portal for staff review.
- **Automated Email Notifications**: Sends HTML emails via Gmail SMTP when residents register (Welcome Email), get Approved or Rejected (Status Update Email), or receive an Announcement.
- **Live Auto-Refresh**: Dashboards, resident tables, notifications, timers, SK Logs, Activity Logs, and Login/Register open-hours status update automatically in the background every **3 to 5 seconds**—no manual browser refresh required.
- **Complete Audit Trail (SK Logs)**: Records every login and logout across **Admins**, **Members**, and **Residents**, plus a dedicated **Activity Logs** tab tracking who was **Accepted**, **Rejected**, placed **On Hold**, or **Renewed**.

### 1.2 User Roles at a Glance


| Role | How Account Is Created | Primary Responsibilities |
| --- | --- | --- |
| **Admin** | Pre-configured in database | Full system control: manage open/renewal timers, review & approve/reject/hold applicants, create Member accounts, approve Member edit requests, post announcements, manage SK Logs. |
| **Member** | Created by Admin (`Create Account`) | Assist in reviewing applicant lists and credentials. Starts in read-only mode for status changes and must request temporary Edit Permission from an Admin. |
| **Resident** | Self-registers on `/register` during Open Hours | Youth applicant (ages 12–18). Uploads initial credentials, submits renewal files during Renewal Hours, tracks approval status, and reads Disbursement announcements. |


> **ONLINE VS. OFFLINE OPERATION**: All core features (login, registration, dashboards, file uploads, approvals, SK Logs, and Disbursement board announcements) run locally on the host computer and database without requiring internet. An internet connection is only needed when sending **real emails** via Gmail SMTP (otherwise emails fall back to console logs if SMTP credentials are not configured).


## 2. Getting Started & Logging In


### 2.1 Accessing the Portal

1. Open any modern web browser (Chrome, Edge, Firefox, or Safari).
2. Navigate to the portal URL provided by your SK office (by default `http://localhost:5173` on the host PC).
3. You will arrive at the **Login** screen displaying the Sangguniang Kabataan header.

### 2.2 How to Log In

1. Select your account role from the dropdown menu: **Admin**, **Resident**, or **Member**.
2. Enter your **Username**.
3. Enter your **Password**. Click the **eye icon** on the right side of the password box to show or hide what you typed.
4. Click the **Login** button to open your dashboard.

> **IMPORTANT: OFFICE OPEN HOURS FOR RESIDENTS**: Residents can only log in or register while **Office Open Hours** are active. If the office is closed, the Register link changes to **"Registration is closed"** and resident login is blocked until an Admin opens office hours. **Admins** and **Members** can log in at any time.


### 2.3 First-Time Login Password Change (SK Members)

When an Admin creates a new **Member** account, the system requires that Member to set a private password on their first login:

1. Log in using the temporary username and password given by the Admin.
2. The **Create New Password** modal appears automatically.
3. Type your **New Password** and **Confirm New Password** (you can click the eye icon on either field to verify your entry).
4. Click **Save New Password**, then log in again with your new password.

---


## 3. Resident (Youth Applicant) Guide


### 3.1 Eligibility Requirements

- **Age Range**: Applicants must be between **12 and 18 years old** (calculated automatically from Birthdate). Applicants under 12 are flagged as *underage*; over 18 as *overage*.
- **School Level**: Junior Highschool (**Grades 7, 8, 9, 10**) or Senior Highschool (**Grades 11, 12**).
- **Office Hours**: Registration is available only when **Open Hours** are active.

### 3.2 Registering a New Resident Account

1. On the Login page, click **Register Here**.
2. Complete all required fields across the two columns: **Full Name**, **Username**, **Email**, **Address**, **Birthdate** (Age auto-fills), **Gender**, **Contact Number**, **Backup Contact Number**, **Current School**, **School Level**, **Grade**, **Password**, and **Confirm Password**.
3. Click **Register**. Once submitted, your account is created with **Pending** status and a **Welcome Email** is sent to your email address.
4. Wait for automatic redirection to the Login page, then sign in as **Resident**.

### 3.3 Navigating the Resident Dashboard

The left sidebar gives Residents access to four tabs:


| Sidebar Tab | Purpose |
| --- | --- |
| **Profile** | Displays your personal info, profile photo (click photo to Upload, Change, or Delete), and live **APPROVED** status banner once approved by an Admin. |
| **Credentials** | Upload initial application documents: **Birth Certificate** (max 1 file), **COG / Certificate of Grades** (multiple allowed), **Student ID** (multiple allowed), and **Certificate of Residency** (max 1 file). |
| **Renewal** | Upload updated **COG / Certificate of Grades** and **Student ID** during active **Renewal Open Hours**. Uploading here automatically records a **Renewed** activity in SK Logs. |
| **Disbursement** | View official announcements and disbursement schedules posted by the SK Admin (automatically filtered for All Residents or Approved Residents). |


### 3.4 Uploading Credentials & Renewals

1. Open the **Credentials** tab (for first-time application) or the **Renewal** tab (for periodic renewal).
2. Click **Choose file** or **Choose files** inside the corresponding document box and select the image or document from your device.
3. Uploaded filenames appear immediately beneath the box and are visible to SK Staff for verification.

> **RENEWAL HOURS NOTICE**: If **Renewal Open Hours** are closed, a red notice banner appears on the Renewal tab and upload buttons are disabled until an Admin opens Renewal Hours.


### 3.5 Account Settings & Logging Out

- Click the three-dot menu (**⋮**) on the top-right banner of your dashboard.
- Select **Account** to view or update your Password and Contact Number in **Account Settings**.
- Select **Logout** to safely end your session and record your **Time Out** in SK Logs.

---


## 4. SK Administrator Guide

Administrators have complete control over applicant processing, open-hours timers, staff accounts, edit permissions, announcements, and audit logs.


### 4.1 Dashboard Layout & Top Controls

- **Notification Bell (Top Left)**: Shows a red badge for new resident credential uploads and incoming Member edit requests. Click the bell to view recent notifications and approve pending edit requests directly.
- **Search Bar (Magnifying Glass)**: Click to filter applicants by name, age, email, or contact number—or filter **SK Logs** and **Activity Logs** by name, username, role, or action.
- **Three Summary Cards**:
  - **Card 1 (Dynamic Count)**: Displays the total for the current page (`REGISTERED`, `APPROVED`, `RENEWED`, `REJECTED`, `ON HOLD`, `ACTIVE` sessions, or `PENDING REQUESTS`).
  - **Card 2 (Timer Card)**: Shows the live countdown for **OPEN HOURS** (or **RENEWAL OPEN HOURS** when on the Renewal tab). Click this card to open or close hours.
  - **Card 3 (REVIEWED)**: Tracks how many registered applicants have been inspected.

### 4.2 Managing Office Open Hours & Renewal Hours

1. To control **Resident Login & Registration**, click the Timer Card from any standard tab (e.g., *Registered Applicant*) to open **"Open till when?"**.
2. To control **Resident Renewal Uploads**, switch to the **Renewal** sidebar tab first, then click the Timer Card to open **"Renewal Open till when?"**.
3. Choose a duration (**2, 6, 8, 12, or 24 hours**) to open, or click **CLOSED** to close immediately.
All open Login, Register, and Resident Dashboard pages sync automatically within 3–5 seconds.


### 4.3 Reviewing & Updating Applicants

1. Open **Registered Applicant** (or **Approved**, **Renewal**, **Rejected**, or **⋮ → On Hold**).
2. Click any resident's **name** to expand their uploaded credentials table (Birth Certificate, COG/Grades, Student ID, Certificate of Residency). Expanding a Registered Applicant automatically marks them as **Reviewed**.
3. Click any uploaded document link to inspect the file in a new tab.
4. Change the applicant's status:
  - On **Registered** or **On Hold**: Use the status dropdown (**Pending**, **Approved**, **Rejected**, **Hold**).
  - On **Approved** or **Renewal**: Click the row's **⋮** action icon and pick **Approve**, **Reject**, or **Hold**.
5. When marked **Approved** or **Rejected**, the system automatically emails the resident with their status result and records the action in **Activity Logs**.

### 4.4 Creating SK Member Accounts

1. Click the banner's three-dot menu (**⋮**) and select **Create Account**.
2. Enter the staff member's **Name**, **Username**, and initial **Password**.
3. Click **Create Account**. Share the credentials with the Member; they will be prompted to set their own password on first login.

### 4.5 Approving Member Edit Permission Requests

SK Members cannot change resident statuses unless an Admin grants permission for their current session:

1. Open the **Request** tab in the sidebar (or check the Notification Bell).
2. Review pending requests showing Username, Date Requested, and Status.
3. Click **Approve** to grant temporary edit access or **Reject** to deny it. Approved access automatically resets when the Member logs out or logs in again.

### 4.6 Posting & Managing Announcements

1. Click **Announcement** in the sidebar.
2. Under **Post New Announcement**, enter a **Title** and **Message**.
3. Choose **Target Audience**: **All Residents** or **Approved Residents Only**.
4. Select at least one **Sending Method**: **Email** (sends via Gmail SMTP), **Disbursement Board** (posts to Resident Dashboard), or **Both**.
5. Click **Post Announcement**. Previously posted announcements appear in the **Posted Announcements** table where Admins can delete outdated posts.

### 4.7 Monitoring SK Logs (Login/Logout & Activity Logs)

Click **SK Logs** in the sidebar to view two sub-tabs:

- **Login / Logout Logs**: Lists every user who logged in or out of the system—including **Admin**, **Member**, and **Resident** accounts—showing **Name**, color-coded **Role** badge, **Time In**, **Time Out** (or *Active Session*), and **Total** duration.
- **Activity Logs**: Lists every applicant status change and renewal event, showing **Resident**, color-coded **Activity** badge (**Accepted**, **Rejected**, **On Hold**, **Renewed**), **Performed By** (with role badge), **Details**, and **Date & Time**. Use the filter pills (**All**, **Accepted**, **Rejected**, **On Hold**, **Renewed**) or search bar to narrow results.

### 4.8 Admin Maintenance Tools (⋮ Banner Menu)


| Menu Action | What It Does |
| --- | --- |
| **On Hold** | Opens the On Hold Applicants list. |
| **Clear Review** | Resets the **Reviewed** counter back to `0` for all residents. |
| **Clear Active** | Closes all currently open *Active Session* entries in Login/Logout Logs by stamping their Time Out. |
| **Clear All** | Permanently deletes all Login/Logout rows in `sk_logs`. |
| **Clear Activities** *(inside Activity Logs tab)* | Permanently deletes all rows in `activity_logs`. |
| **Create Account** | Opens the modal to add a new SK Member account. |
| **Logout** | Logs out the Admin and records their session Time Out. |


---


## 5. SK Member (Staff) Guide

SK Members assist Administrators with viewing applicants, verifying uploaded documents, and updating statuses once granted temporary edit permission.


### 5.1 Member Dashboard Tabs

- **My Profile**: Displays your staff profile card, profile picture controls, and your personal **Login History** table (Time In, Time Out, Total duration).
- **Registered Applicant / Approved Applicant / Renewal / Rejected Applicant** (plus **⋮ → On Hold**): View resident tables and expand rows to inspect uploaded credentials.
- **SK Logs**: View **Login / Logout Logs** and **Activity Logs**.

### 5.2 Requesting Edit Permission

By default, Members start each session in **read-only mode** for changing resident statuses.

1. Either click **⋮ → Request Edit** in the banner, or attempt to change any resident's status.
2. When the **Request Permission to Admin** modal appears, click **REQUEST**.
3. Wait for an Admin to approve your request. The modal checks automatically every few seconds and displays **Access Granted** as soon as approved.
4. You may now approve, reject, or place applicants on hold for the remainder of your session. Permission resets automatically upon logout or your next login.

## 6. Roles & Permissions Quick Reference Matrix


| Feature / Action | Admin | Member | Resident |
| --- | --- | --- | --- |
| Log in while Office Hours are CLOSED | Yes | Yes | No |
| Self-register new account | No | No | Yes (Open Hours) |
| View & upload own credentials | No | No | Yes |
| Submit renewal documents | No | No | Yes (Renewal Hours) |
| View Disbursement announcements | Yes (Manage) | No | Yes |
| View resident lists & inspect uploads | Yes | Yes | No |
| Approve / Reject / Hold applicants | Yes (Always) | With Admin Approval | No |
| Control Open Hours & Renewal timers | Yes | No* | No |
| Create Member accounts | Yes | No | No |
| Approve / Reject Member edit requests | Yes | No | No |
| Post / Delete Announcements | Yes | No | No |
| View SK Logs & Activity Logs | Yes | Yes | No |
| Clear Reviews / SK Logs / Activity Logs | Yes | No | No |

**Note: Always coordinate timer changes with the presiding SK Administrator to ensure office and renewal schedules remain accurate.*


---


## 7. System Setup & Running Locally (Technical Guide)


### 7.1 Prerequisites

- **Node.js** (v18+ recommended) and **npm** installed.
- **MySQL Server** installed and running locally on port `3306`.

### 7.2 Environment Configuration (.env)

Configure database and optional Gmail SMTP settings inside `SK-SYSTEM/server/server/.env` (use `.env.example` as a template):


| Variable | Description | Example Value |
| --- | --- | --- |
| `DB_HOST` | MySQL host address | `localhost` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | *(your MySQL password)* |
| `DB_NAME` | Database name (auto-created on startup) | `sk_system` |
| `SMTP_HOST` | SMTP mail server host | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP port (`465` for SSL) | `465` |
| `SMTP_SECURE` | Use TLS/SSL (`true` for port 465) | `true` |
| `SMTP_USER` | Sender Gmail address | `your-sk-email@gmail.com` |
| `SMTP_PASS` | 16-character Google App Password | *(generated in Google Account)* |


### 7.3 Starting the Application

1. **Start MySQL Server** on the host computer.
2. **Start the Backend API (Terminal 1)**: Open a terminal in `SK-SYSTEM/server/server` (or the root folder) and run `node index.js`. Confirm you see `Server running on port 5000` and `Connected to MySQL`.
3. **Start the Frontend (Terminal 2)**: Open a terminal in `SK-SYSTEM` and run `npm run dev`. Open the URL displayed by Vite (typically `http://localhost:5173`).

### 7.4 Database Tables (Auto-Created on Startup)


| Table Name | Stored Information |
| --- | --- |
| `users` | All Admin, Member, and Resident accounts, personal/school details, approval status (`0`=Pending, `1`=Approved, `2`=Rejected, `3`=Hold), `reviewed`, and `must_change_password`. |
| `uploads` | Metadata linking uploaded document files (`birthCertificate`, `grades`, `studentId`, `residency`) to residents; physical files are stored in `uploads/`. |
| `edit_requests` | Member edit-permission requests (`pending`, `approved`, `rejected`, `none`). |
| `sk_logs` | Login (`time_in`) and logout (`time_out`) records with `role` for Admins, Members, and Residents. |
| `activity_logs` | Audit records of applicant actions (`accepted`, `rejected`, `on_hold`, `renewed`, `pending`) and who performed them. |
| `announcements` | Posted announcements with `target_audience` and `sending_method`. |


## 8. Troubleshooting & Frequently Asked Questions


| Issue / Question | Cause & Solution |
| --- | --- |
| **"Registration is closed" or Resident cannot log in** | Office Open Hours are closed (timers also reset to closed whenever the backend restarts). Have an Admin log in, click the Timer Card, and select open hours (e.g., 8 hours). |
| **Renewal upload buttons are disabled** | Renewal Open Hours are closed. Have an Admin go to the **Renewal** tab, click the Timer Card, and set Renewal Open Hours. |
| **"Applicant is underage" or "Applicant is overage"** | Resident registration is strictly restricted to ages **12 to 18** based on the entered Birthdate. |
| **Emails are not being delivered** | Verify the host PC has internet access and that `SMTP_USER` and a valid 16-character Gmail App Password (`SMTP_PASS`) are set in `SK-SYSTEM/server/server/.env`. Restart `node index.js` after editing `.env`. |
| **"Unable to connect to the server"** | The Express backend (`node index.js` on port `5000`) is not running. Start it in a terminal and verify MySQL is running. |
| **Do I need to refresh the page to see new activity?** | No. The portal automatically refreshes tables, counts, notifications, SK Logs, Activity Logs, announcements, and open-hours timers every 3–5 seconds in the background. |
| **Uploaded images/documents do not preview** | Confirm the backend server is running on port `5000` and that the `uploads/` folder has not been moved or deleted. |
