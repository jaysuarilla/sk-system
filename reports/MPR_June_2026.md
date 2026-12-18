# SYSTEM INTEGRATION AND ARCHITECTURE
## MONTHLY PROGRESS REPORT

### Student Information
| DATE SUBMITTED | 07/02/2026 | MPR NO: | 4 |
| :--- | :--- | :--- | :--- |
| **SECTION** | 3B | | |
| **PROJECT TITLE** | Scholarship Assistance Management System | | |
| **STUDENTS NAME** | 1. Suarilla, Jay Ynewson – Project Leader <br> 2. Toledo, Jannela C. – Technical Leader <br> 3. Mercado, Czarina Cassandra V. – Documentation Leader <br> 4. Ramos, Lory Diane N. – Communication Leader <br> 5. Dolot, Princess Fabienne E. – Quality Assurance Leader | | |

---

### 1. Tasks Planned for the Month
* **Database Setup**: Configure and integrate the MySQL database on the system (postponed from May due to storage limitations on the development laptop).
* **Member edit authorization flow**: Implement a request-based permission workflow restricting member accounts from modifying resident statuses without admin approval.
* **Activity logging (SK Logs)**: Set up login history, session tracking, and logout timestamps to monitor portal usage by staff.
* **Notification System**: Build a notification dropdown in the dashboard header for uploads and permission requests.
* **User profile avatars**: Allow residents and members to upload, change, and delete profile avatars.

### 2. Tasks Accomplished
* **MySQL Database Integration**: Successfully installed, configured, and integrated the MySQL database server on the system (resolved by purchasing a new development laptop to host the database environment).
* **Edit Request System**: Added `edit_requests` database table and backend API endpoints. Developed a front-end modal that blocks status actions for members until an admin approves their edit request.
* **SK Logs backend and tracking**: Created the `sk_logs` database table. Created `/api/sk-logs`, `/api/logout-log`, and `/api/sk-logs/clear-active` APIs.
* **UI Login Timer and History**: Built a session duration tracker in the member dashboard showing total active login hours ("Open Hours") and a Login History log table.
* **Notification Bell**: Built a real-time notification bell dropdown in the dashboard header that queries both upload events and edit request permissions, providing quick action triggers (e.g., direct "AGREE" button for admins).
* **Avatar Uploads & Management**: Implemented base64 Profile Image upload, view, and deletion using FileReader and localstorage/DB synchronization.

### 3. Current System Status
* The database environment is stable, fully operational, and hosted on the new development laptop.
* The member-level authorization gates are fully operational; status alterations now require active edit permissions.
* The system session logging is stable, automatically capturing sign-in times, sign-out times, and calculated duration.
* The notifications dropdown functions as expected, dynamically displaying badge counts and details for files uploaded and edit permissions requested.
* Profile avatars are rendered properly for active profiles.

### 4. Problems Encountered
* **Dangling active sessions**: Closing the browser window/tab directly without clicking the logout button caused sessions to remain marked as "Active" (NULL logout timestamp) indefinitely.
* **Notification overload**: Clogging of the notification feed from cumulative historical data made it difficult to manage new alerts.

### 5. Actions Taken / Solutions
* **Admin session cleanup command**: Added a "Clear Active" command to the admin dropdown menu that forces all dangling logs to close (setting `time_out = CURRENT_TIMESTAMP`).
* **Notification feed capping**: Modified `/all-uploads` SQL query to fetch and limit returned notifications to the 30 most recent entries.

### 6. Plan for Next Month
* **Announcement/Disbursement Board**: Build a disbursement notice board where admins can publish announcements for residents.
* **Target Audience Controls**: Add options to send updates to all residents or approved residents only.
* **Communication Channels**: Implement automated email delivery alongside app-based notifications.
* **Nodemailer Integration**: Integrate email transport services to dispatch notifications to residents' emails.

---

**Prepared by:**  
Mercado, Czarina Cassandra V.  
Documentation Leader  
Date: 07/02/26  

**Checked by:**  
PROF. ERNANIE M. CARLOS JR., MIT  
Subject Adviser  
Date: __________  
