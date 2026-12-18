# SYSTEM INTEGRATION AND ARCHITECTURE
## MONTHLY PROGRESS REPORT

### Student Information
| DATE SUBMITTED | 06/02/2026 | MPR NO: | 3 |
| :--- | :--- | :--- | :--- |
| **SECTION** | 3B | | |
| **PROJECT TITLE** | Scholarship Assistance Management System | | |
| **STUDENTS NAME** | 1. Suarilla, Jay Ynewson – Project Leader <br> 2. Toledo, Jannela C. – Technical Leader <br> 3. Mercado, Czarina Cassandra V. – Documentation Leader <br> 4. Ramos, Lory Diane N. – Communication Leader <br> 5. Dolot, Princess Fabienne E. – Quality Assurance Leader | | |

---

### 1. Tasks Planned for the Month
* **Admin applicant viewing**: Allow admin and members to view all registered resident applicants in a centralized list.
* **Applicant approval and status management**: Introduce approval statuses (Approved, Rejected, Hold, Pending) to manage scholarship applications.
* **Credential/document viewing**: Enable admin to view and access files uploaded by resident applicants.
* **Applicant review tracking**: Improve resident verification workflow by tracking which profiles have been reviewed by the staff.
* **Testing and reliability**: Continue refining backend database interactions and endpoint stability.

### 2. Tasks Accomplished
* **Centralized applicant lists**: Designed custom lists for Registered, Approved, Rejected, and On Hold applicant categories inside the Admin and Member dashboards.
* **Dynamic status modification API**: Implemented `/api/resident-status/:id` PUT endpoint supporting status codes (0: Pending, 1: Approved, 2: Rejected, 3: Hold) and recording `approved_at` or `rejected_at` timestamps.
* **Collapsible credential tables**: Created an expanded row detail in the applicant lists that displays a structured table of documents (Birth Certificate, Certificate of Grades, Student ID, Certificate of Residency).
* **Reviewed state tracker**: Added a `reviewed` column to the `users` table and created `/api/resident/review` and `/api/resident/reset-reviewed` APIs to manage applicant evaluation progress.
* **DB Schema updates**: Expanded the `users` table to store gender, school, fullname, reviewed flag, status timestamps, and created the `uploads` table to track uploaded document metadata.

### 3. Current System Status
* Database setup is temporarily constrained to a limited local dev environment due to hardware storage limitations.
* Centralized applicant dashboards are functional with local test data, showing applicants sorted by registration date.
* Credential viewing is set up, displaying document tables to prepare for uploaded files.
* Local status updates work on test files, awaiting full database installation.

### 4. Problems Encountered
* **Stale dashboard data**: When new residents registered or updated their profiles, admins/members working on the dashboard had to manually refresh the page to see changes.
* **Unauthorized changes by members**: Members were able to edit applicant status without admin review or oversight, creating potential consistency issues.
* **Database installation incomplete**: The MySQL database configuration was not accomplished this month due to a lack of storage space on the development laptop, preventing full local integration.

### 5. Actions Taken / Solutions
* **Short-polling implementation**: Integrated a 5-second interval short-polling mechanism on the dashboard to automatically refresh applicant lists, statistics, and log states.
* **Planned Edit Authorization**: Documented the need for a member Edit Permission Request system to require admin approval before status updates are allowed by member roles.
* **Hardware Upgrade Plan**: Proposed the purchase of a new development laptop with sufficient storage capacity to successfully install and host the MySQL database environment next month.

### 6. Plan for Next Month
* **Database Setup**: Configure and integrate the MySQL database on the system (using a new development laptop to resolve storage limitations).
* **Edit Request System**: Build a request-and-approval system allowing members to request temporary edit permission from the admin.
* **SK Logs**: Create database tables and UI interfaces to track active login and logout sessions for admins and members.
* **Notification System**: Build a real-time notification bell dropdown in the header for credential uploads and edit permission requests.
* **Avatar Uploads**: Enable profile image uploading and management for user profiles.

---

**Prepared by:**  
Mercado, Czarina Cassandra V.  
Documentation Leader  
Date: 06/02/26  

**Checked by:**  
PROF. ERNANIE M. CARLOS JR., MIT  
Subject Adviser  
Date: __________  
