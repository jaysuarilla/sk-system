# SYSTEM INTEGRATION AND ARCHITECTURE
## MONTHLY PROGRESS REPORT

### Student Information
| DATE SUBMITTED | 07/13/2026 | MPR NO: | 5 |
| :--- | :--- | :--- | :--- |
| **SECTION** | 3B | | |
| **PROJECT TITLE** | Scholarship Assistance Management System | | |
| **STUDENTS NAME** | 1. Suarilla, Jay Ynewson – Project Leader <br> 2. Toledo, Jannela C. – Technical Leader <br> 3. Mercado, Czarina Cassandra V. – Documentation Leader <br> 4. Ramos, Lory Diane N. – Communication Leader <br> 5. Dolot, Princess Fabienne E. – Quality Assurance Leader | | |

---

### 1. Tasks Planned for the Month
* **Admin Announcement System**: Implement a dashboard panel for admins to create and publish notifications.
* **Target Audience Selection**: Enable filtering of announcements (All Residents vs. Approved Residents Only).
* **Multi-channel Announcements**: Develop features to broadcast announcements through the app's Disbursement Board, email notifications, or both.
* **Nodemailer Integration**: Set up email transport services to automate notification delivery to resident emails.
* **Resident Disbursement Feed**: Build a timeline feed in the resident portal to display active announcements.

### 2. Tasks Accomplished
* **Announcement backend endpoints**: Created the `announcements` database table and backend API endpoints: `/api/announcements` (create/get), `/api/announcements/resident/:userId` (filtered fetch), and `/api/announcements/:id` (delete).
* **Admin Announcement management panel**: Developed a dynamic UI dashboard component for admins to compose subjects/messages, select target audiences, choose distribution channels, and delete posted notices.
* **Nodemailer and console fallback**: Integrated Nodemailer mail transporter with environment configurations, and implemented a visual console log box fallback for development/testing without SMTP credentials.
* **Resident Disbursement Page**: Added a dedicated Disbursement tab and vertical announcement feed inside the resident view that filters visibility based on the resident's approval status.
* **Management tools**: Enabled immediate deletion of announcements with confirm popups, automatically synchronizing changes.

### 3. Current System Status
* The Announcement system is fully operational. Admins can create and target notices, which are automatically filtered and loaded dynamically in the resident's dashboard.
* Multiple broadcast methods (Email, app Disbursement Board) are fully functional.
* Email dispatch works asynchronously in the background.

### 4. Problems Encountered
* **Missing SMTP environment configuration**: In development environments without configured SMTP server details, executing email broadcasts threw errors that interrupted the announcement saving process.
* **Broadcasting delay/timeout**: Standard email dispatching block slowed down HTTP response times, raising potential timeout risks if sending to many residents.

### 5. Actions Taken / Solutions
* **Mock SMTP console log fallback**: Coded a validation check inside the backend mail handler. If SMTP host or user variables are missing, the server prints a formatted simulated email structure to the console log instead of crashing.
* **Asynchronous dispatch implementation**: De-coupled the email delivery loop from the main DB transaction. The API immediately responds with a success message to the admin UI, handling email delivery asynchronously in the background.

### 6. Plan for Next Month
* **Performance optimization**: Implement database indexes and query optimization for quick resident lookup.
* **Production database migration**: Write structured SQL migration scripts for easy setup on the production host.
* **Access security enhancement**: Integrate JWT token-based authentication and secure password hashing.
* **User Acceptance Testing (UAT)**: Prepare system for end-user testing and final delivery.

---

**Prepared by:**  
Mercado, Czarina Cassandra V.  
Documentation Leader  
Date: 07/13/26  

**Checked by:**  
PROF. ERNANIE M. CARLOS JR., MIT  
Subject Adviser  
Date: __________  
