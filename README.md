# CBC Management — Christ Bible College Student & Exam Portal

A full-stack **React.js**, **Node.js**, and **PostgreSQL** web application built for **Christ Bible College (CBC), Bangalore** (*Love. Serve. Share.*) to manage student admissions, strict in-memory role-based access control, 4-semester course fee schedules and installments, academic evaluations and semester assignments, online examinations, multi-course Master Score Sheets, bilingual Question Banks, faculty resource sharing, campus accommodation schedules, printable reports and course PDFs, prayer requests, and an interactive portal help assistant.

---

## 🚀 Key Features

* **Public Portal, Student Life & Bilingual Outreach (`Home`, `CoursesScreen`, `BatchesScreen`, `FlashAnnouncement`, `AdmissionsPopup`, `FloatingSocialBar`, `Footer.jsx` & `server.js`):**
  * Showcases Christ Bible College's vision, spiritual pillars (*Oneness in Christ*, *Spirit of Service*, *Kingdom Reach*), campus and online fellowship life (Gauribidanur campus & online BTC across India), daily rhythms (*Morning Prayer & Worship*, *Shared Meals & Fellowship*, *Village Outreach & Evangelism*, *Sports & Team Fellowship*), Sunday worship details (`9:00 AM` at `#521, Alkapura Gate, Gauribidanur, Karnataka`), and bilingual English/Telugu notices.
  * Provides a live database-driven announcement banner (`GET /api/announcements`), admissions popup modal (`AdmissionsPopup`), responsive right-edge quick links (`FloatingSocialBar`), public or anonymous prayer request submissions (`POST /api/prayer-requests`) indexed via `idx_prayer_requests_submitted_at` with optional SMTP email notifications, a three-column institutional global footer (`Footer.jsx` / `Footer.css`), and side-by-side **View** and **Download PDF** actions for course syllabi, prospectuses, and application forms (`public/documents/`).
* **Online Examination Portal, Bilingual Question Bank & Multi-Course Master Score Sheet (`ExaminationScoreScreen`, `ExaminerBatchSchedule`, `ExamQuestionManager`, `LiveExamPortal`, `MasterScoreSheet`, `ExaminationHelpers`, `ExamAnswerSheetPdf` & `backend/examination.js`):**
  * **Step 1 — Batch Scheduling & IST Window Control (`ExaminerBatchSchedule.jsx` & `ExaminationScoreScreen.jsx`):** Configure batch-wise daily exam dates, courses, and active IST exam windows (`7:00 AM – 6:00 AM IST` active window; locked `6:00 AM – 6:59 AM IST`), with `seenTrackSubjects` deduplication ensuring exact 5 unique subjects per semester across shared curriculum tracks (`dth_bth`, `mdiv_mth`). *(Obsolete `EnableExamsControl` removed.)*
  * **Step 2 — Bilingual Question Bank & Answer Keys (`ExamQuestionManager.jsx` & `LiveExamPortal.css`):** Add, edit, validate, and delete Telugu & English multiple-choice questions and Options A–D in PostgreSQL (`/api/exams/questions`), featuring a responsive 2-column form grid, 2×2 bilingual option preview cards, answer-key validation against empty option slots, and safe response unwrapping (`unwrapApiResponse`) for both raw Fetch `Response` and pre-parsed JSON payloads.
  * **Step 3 — Live Exam Room (`LiveExamPortal.jsx`):** Administer single-attempt timed exams with immediate server-side auto-grading in PostgreSQL and printable Answer Sheet PDFs (`ExamAnswerSheetPdf.js` + `public/ExamReportPrint.css`).
  * **Step 4 — Multi-Course Master Score Sheet (`MasterScoreSheet.jsx` & `MasterScoreSheet.css`):** Filter scores across individual tracks (`BTC`, `D.Th`, `B.Th`, `M.Div`, `M.Th`) or `ALL COURSES` (all 49 configured subjects), single-line Year/Semester pills, Batch dropdown, and live student search. Displays color-coded Year & Semester grid cards, matches submissions resiliently across student ID, email, roll number, and honorific-stripped names/subject titles, includes a dedicated **Faculty / Admin Preview & Unlinked Attempts** card, and exports individual Answer Sheet PDFs, Student Score Report PDFs, and Master Score Sheet PDFs.
* **Faculty Resources, Prominent Division Headings & Authenticated Binary Downloads (`FacultyResourcesScreen`, `ResourceCategoryCard`, `useFacultyResourceActions`, `ResourceFilterBar`, `ResourceUploadForm` & `backend/facultyDocuments.js`):**
  * Supports course-subject and miscellaneous file uploads (up to **25 MB**) via click-to-upload, drag-and-drop onto deduplicated subject/category cards, or the structured upload form.
  * Highlights curriculum division and semester headers (`.fr-cat-subgroup-header`) with color-coded gradient banners (`accent-amber` for Old Testament, `accent-blue` for New Testament, `accent-purple` for Life of Christ, and `accent-teal` for Year/Semester groups), thick left accent borders, and high-contrast 16px headings.
  * Uses authenticated `apiFetchBlob()` (`responseType: 'blob'`) in `src/utils/api.js` and in-tab browser downloads in `ResourceCategoryCard` so binary files (PDFs, images, Office documents, spreadsheets, text/CSV) download cleanly without passing binary bytes through UTF-8 JSON parsing or opening unauthenticated SPA tabs.
  * Exposes `Content-Disposition` (with ASCII fallback and UTF-8 `filename*`) from `GET /api/faculty-documents/:id/download` in `backend/facultyDocuments.js`, supports batch SMTP email distribution to matching student rosters, and prepares share-ready files on demand for WhatsApp / Web Share.
* **4-Semester Course Fee, Installment Schedule & CBC Fee Structure (`FeePaymentsScreen`, `feeStructure.js`, `FeeSeedForm`, `FeePaymentDetailsCard`, `FeeInstallmentDrawer`, `FeePaymentHistorySection`, `FeeStatusOverviewTable`, `feePdfExports.js` & `backend/feePayments.js`):**
  * Applies the CBC course fee rule across all fee-applicable courses while excluding tuition-free **BTC** courses:
    * **D.Th:** **Rs. 1,000** Application & Admission fee + **Rs. 500/month** tuition fee over 24 months (**Rs. 12,000**) + **Rs. 3,000** Graduation, Certificate & Marks Memo fee = **Rs. 16,000** total course fee (**Rs. 4,000** per semester across 4 semesters).
    * **B.Th, M.Min / M.Div & M.Th:** **Rs. 1,000** Application & Admission fee + **Rs. 500/month** tuition fee over 24 months (**Rs. 12,000**) + **Rs. 5,000** Graduation, Certificate & Marks Memo fee = **Rs. 18,000** total course fee (**Rs. 4,500** per semester across 4 semesters).
  * Defaults **Total Course Fee (Rs.)** in the Admin schedule card to the computed CBC Rule total as a read-only field that unlocks on click for custom fee overrides (`6` installments/semester by default, uneven remainders split cleanly across 4 semesters), and displays the 4-semester fee schedule UI consistently across **D.Th**, **B.Th**, **M.Min / M.Div**, and **M.Th** (even when zero students are enrolled in a selected course yet).
  * Includes a `YYYY-YYYY` calendar-style Academic Year picker popover, circular fee completion progress ring, clickable 4-semester breakdown cards, a centered **PhonePe UPI QR** popup modal (`cbc4abc@sbi` / `BOLLE SURESH BABU`) with one-click UPI ID copy, categorized installment recording (`Course Fee`, `Application & Admission Fee`, `Tuition Fee (Monthly)`, `Graduation & Certificate Fee`, `Other`), printable PDF receipts, and a Staff Student Fee Payment Status Overview (`Pending`, `Fully Paid`, `Plan Not Set`) with PDF report export.
* **Student Profile Management, Extended Admission Forms & Batch Admissions (`StudentFormScreen`, `StudentFormConstants`, `StudentPhoneField`, `StudentEducationSection` & `backend/studentDetails.js`):**
  * Supports streamlined registration for **BTC** and dynamically reveals extended Admission Form fields (Date of Birth with `Age > 18` validation, Mother Tongue, Other Languages, Gender, Town/City/District/State/Country/Pin Code address fields, Father's & Mother's Names, Marital Status with dynamic Husband/Wife details, Children count, and Occupation) for **D.Th**, **B.Th**, **M.Min / M.Div**, and **M.Th**.
  * Includes a searchable country dial-code selector (`StudentPhoneField`, defaulting to `IN | +91`) with automatic country-specific digit length limits and validation powered by `libphonenumber-js` (`getExampleNumber`, `validatePhoneNumberLength`, and `isValidPhoneNumber`).
  * Includes an educational qualification table (`StudentEducationSection` — Degree/Qualification, Institution/Board/University, 4-digit Year, dynamic row add/remove, and required/optional validation) plus *"How did you know about Christ Bible College?"* referral tracking.
  * Enforces mandatory Passport Photo and Supporting Document upload (**ID proof or Education Document**) across frontend and backend layers with multipart `FormData` boundary safety in `src/utils/api.js`, while keeping Batches 1–7 closed and Batches 8–20 open.
* **Admin-Only "FOR OFFICE USE ONLY" Review Panel (`StudentFormScreen` & `backend/studentDetails.js`):**
  * Displays a dedicated boxed **FOR OFFICE USE ONLY** panel strictly to **Admin** users (`userRole === 'admin'`) for recording application receipt, application fee receipt, student photograph verification, reviewer name, **Approved / Rejected / Pending** decision with date, and remarks—protected by role checks in both the UI and `PUT /api/students/:id/office-use`.
* **In-Memory Session Security, RBAC & PostgreSQL Curriculum Context (`AuthContext.jsx`, `CurriculumContext.jsx`, `api.js`, `backend/curriculum.js` & `backend/auth.js`):**
  * Maintains strict in-memory session isolation (`setMemoryAuthToken` / `getMemoryAuthToken`) across page reloads, purging legacy token/user keys from both `localStorage` and `sessionStorage` via `clearPersistedAuthStorage()`.
  * Loads courses, shared curriculum tracks (`dth_bth`, `mdiv_mth`), sections, subjects, and active BTC batches live from PostgreSQL (`GET /api/curriculum` & `src/DB_Scripts/courses.sql`) with unmount-safe `isMountedRef` guards and memoized selectors.
  * Supports Email + Password login, Email OTP verification, Guest registration sessions with account upgrades, and case-insensitive `hasRole(...allowedRoles)` RBAC guards (`Admin`, `Faculty`, `Student`, `Anonymous/Guest`).
* **CBC Portal Assistant Chatbot (`CbcChatbot` & `backend/chatbot.js`):** Floating bottom-left help assistant supporting quick-question chips, bold Markdown formatting, role-aware live PostgreSQL lookups (admin/faculty statistics and student admission/exam snapshots), and an automatic client-side FAQ fallback for offline/serverless resilience.
* **Academic Evaluations, Morning Devotions & Semester Assignments (`AcademicEvaluationsScreen`, `CategorySubjectCard`, `CourseAssignmentsPanel`, `MorningDevotionSection`, `SemesterAssignmentsScreen` & `backend/academicEvaluations.js`):** Track professor-subject assignments, course assignments, exam completion, notes submission, and morning devotion attendance.
* **Campus Accommodation & Calendar (`CampusAccomodationCalendarScreen` & `backend/campusStay.js`):** Manage arrival/departure windows (minimum 2-hour duration validation) and accompanying family member counts for admitted students and staff.
* **Dedicated Print Stylesheets (`public/CampusAccommodationPrint.css`, `public/ExamReportPrint.css` & `public/StudentDirectoryPrint.css`):** Provides dedicated print stylesheets for clean physical printing and PDF exports of campus accommodation logs, exam reports, and student directories.
* **Dynamic Batch-Wise Photo Gallery (`BatchesScreen`):** Automatically scans `src/assets/images/batches/batch-<number>/` folders via Webpack `require.context()`, builds a sorted dropdown menu, and opens full-screen lightbox previews with zero code edits for future batches.
* **Directory Filtering, Printable PDF Exports & Shared Utilities (`StudentDirectoryTable`, `StudentDirectoryPdfExport`, `AdminStudentFilterBar`, `CourseSubjectSelector`, `StudentSelectDropdown`, `useCourseBatchStudentFilter`, `courseBatchUtils.js`, `curriculumHelper.js`, `exportUtils.js` & `studentIdentityUtils.js`):** Filter registered students by search term, batch, and course; trigger single-line batch admission/updates, edit, or delete actions; and export formatted directory tables or individual student profiles as PDFs.
* **Vercel Serverless & Local Node Support (`server.js`, `api/index.js` & `vercel.json`):** Runs as a standalone HTTP server locally (`node server.js`) with bounded startup DB initialization (`DB_INIT_TIMEOUT_MS`) and route timeout protection (`ROUTE_TIMEOUT_MS`), and as a unified Serverless Function on Vercel (`api/index.js`).

---

## 📂 Project Structure

```text
cbc-students--manager/
├── api/
│   └── index.js                             # Vercel Serverless Function wrapper forwarding /api/* to root server.js
├── backend/                                 # Modular Node.js + PostgreSQL API route handlers
│   ├── academicEvaluations.js               # Professors, subjects, evaluations & morning devotions
│   ├── auth.js                              # JWT auth, OTP verification, guest sessions & RBAC
│   ├── campusStay.js                        # Campus accommodation & calendar CRUD
│   ├── chatbot.js                           # Rule-based + live PostgreSQL chatbot endpoint (POST /api/chatbot)
│   ├── curriculum.js                        # PostgreSQL-backed curriculum tracks, sections, subjects & BTC batches API
│   ├── db.js                                # PostgreSQL connection pool, table migrations & seed data
│   ├── examination.js                       # Exam schedules, question banks & auto-graded submissions
│   ├── facultyDocuments.js                  # Faculty resource uploads, binary download stream & SMTP batch email
│   ├── feePayments.js                       # 4-semester fee plan seeding/updating, installments & recalculation
│   └── studentDetails.js                    # Student registration, validation, file uploads, Office Use & batch admission
├── public/
│   ├── documents/                           # Downloadable & viewable PDFs (prospectuses, application forms & BTC guide)
│   ├── CampusAccommodationPrint.css         # Dedicated print stylesheet for campus accommodation records
│   ├── ExamReportPrint.css                  # Dedicated print stylesheet for examination reports & score sheets
│   └── StudentDirectoryPrint.css            # Dedicated print stylesheet for student directory exports
├── src/
│   ├── assets/
│   │   └── images/
│   │       ├── index.js                     # Central image hub & Webpack require.context() auto-loader for batches
│   │       ├── CBC Logo.jpeg                # Official Christ Bible College logo
│   │       └── batches/                     # Auto-detected batch photo folders (batch-1/ ... batch-10/)
│   ├── components/                          # Reusable UI components
│   │   ├── common/                          # Shared selectors & filter bars
│   │   │   ├── AdminStudentFilterBar.jsx    # Unified course, batch & status filter bar for staff views
│   │   │   ├── CourseSubjectSelector.jsx    # Standardized PostgreSQL-backed course & subject selector
│   │   │   └── StudentSelectDropdown.jsx    # Searchable student selector dropdown
│   │   ├── AdmissionsPopup.jsx              # Institutional admissions modal & responsive styles
│   │   ├── AdmissionsPopup.css              # Admissions popup modal stylesheet
│   │   ├── CbcChatbot.jsx                   # Floating CBC Portal Assistant with live API + offline FAQ fallback
│   │   ├── CbcChatbot.css                   # Chatbot dialog, bubble, suggestion chip & mobile styles
│   │   ├── FlashAnnouncement.jsx            # Live database-driven announcement ticker
│   │   ├── FloatingSocialBar.jsx            # Right-edge social & contact quick links
│   │   ├── FloatingSocialBar.css            # Floating social bar positioning & responsive styles
│   │   ├── Footer.jsx                       # Three-column dark-navy institutional global footer
│   │   ├── Footer.css                       # Global footer layout, Sunday Worship Gathering & responsive rules
│   │   ├── Header.jsx                       # CBC Manager screen switcher tabs
│   │   ├── Login.jsx                        # Password, OTP & Guest login screen
│   │   └── Navbar.jsx                       # Top public & CBC Manager navigation bar
│   ├── context/                             # React authentication & curriculum context providers
│   │   ├── AuthContext.jsx                  # In-memory session state, storage cleanup & hasRole() RBAC helper
│   │   └── CurriculumContext.jsx            # Unmount-safe PostgreSQL curriculum fetcher & memoized selectors
│   ├── hooks/
│   │   └── useCourseBatchStudentFilter.js   # Shared hook for course, batch & student roster filtering
│   ├── DB_Scripts/                          # PostgreSQL schema, curriculum, admission status & role scripts
│   │   ├── AdmissionStatus.sql              # Admission status SQL script
│   │   ├── Batch_8_Inserts.sql              # Batch 8 student insert script
│   │   ├── Batch_9_Inserts.sql              # Batch 9 student insert script
│   │   ├── courses.sql                      # PostgreSQL courses, tracks, sections & subjects seed script
│   │   └── Update_User_Roles.sql            # User role update script
│   ├── screens/                             # Application pages & manager modules
│   │   ├── AcademicEvaluations/             # Subject evaluations, course assignments & morning devotion tracking
│   │   ├── Batches/                         # Batch-wise photo gallery & dropdown filter
│   │   ├── CampusAccommodation/             # Campus stay calendar UI & styles
│   │   ├── Contact/                         # Campus address, phone/WhatsApp & social contact details
│   │   ├── Courses/                         # Theological courses (BTC, D.Th, B.Th, M.Div/M.Min, M.Th) + PDF actions
│   │   ├── Donate/                          # Ministry contribution details
│   │   ├── ExaminationScoreScreen/          # 4-step Examination & Master Score Sheet portal
│   │   │   ├── ExaminationScoreScreen.jsx   # Guided 4-step exam workflow shell with subject deduplication & IST clock
│   │   │   ├── ExaminationScoreScreen.css   # Exam hub hero banner, IST pill & stepper layout styles
│   │   │   ├── ExaminationHelpers.js        # Track resolution, year/semester normalization & score calculators
│   │   │   ├── ExaminerBatchSchedule.jsx    # Step 1 batch-wise exam date and window schedule manager
│   │   │   ├── ExamQuestionManager.jsx      # Step 2 bilingual MCQ & answer key manager with safe API unwrapping
│   │   │   ├── LiveExamPortal.jsx           # Step 3 timed single-attempt student & preview exam room
│   │   │   ├── LiveExamPortal.css           # Exam portal, 2-column question editor & 2x2 option card styles
│   │   │   ├── MasterScoreSheet.jsx         # Step 4 multi-course roster, semester grids, resilient lookup & preview card
│   │   │   ├── MasterScoreSheet.css         # Filter toolbar, semester pills & color-coded grid table styles
│   │   │   └── ExamAnswerSheetPdf.js        # Answer Sheet, Student Score Report & Master Score Sheet PDF exports
│   │   ├── FacultyResources/                # Study material & misc file cards, accent headings, filters & upload actions
│   │   │   ├── FacultyResourcesScreen.jsx   # Deduplicated subject & miscellaneous resource hub
│   │   │   └── FacultyResourcesScreen.css   # Color-coded section headers (OT/NT/LOC/Sem) & card grid styles
│   │   ├── FeePayments/                     # Modular 4-semester course fee & installment portal
│   │   │   ├── FeePaymentsScreen.jsx        # Main screen state, course/batch/student bar & semester tabs
│   │   │   ├── FeePaymentsScreen.css        # Portal shell, filter bar, semester tabs & alert banner styles
│   │   │   ├── feeStructure.js              # Course-specific CBC fee constants, semester splitting & normalization
│   │   │   ├── FeeSeedForm.jsx              # Admin 4-semester plan form, click-to-edit fee & academic year picker
│   │   │   ├── FeeSeedForm.css              # Seed box, academic year popover & read-only/editable fee input styles
│   │   │   ├── FeePaymentDetailsCard.jsx    # Progress ring, fee summary boxes, 4-sem cards & PhonePe QR modal
│   │   │   ├── FeePaymentDetailsCard.css    # Progress ring, summary boxes, 4-sem split cards & QR modal styles
│   │   │   ├── FeeInstallmentDrawer.jsx     # PhonePe QR / SBI transfer info & installment recording form
│   │   │   ├── FeeInstallmentDrawer.css     # Installment drawer & QR preview styles
│   │   │   ├── FeePaymentHistorySection.jsx # Course Fee / Other tabs & installment history cards
│   │   │   ├── FeePaymentHistorySection.css # History category tabs, installment cards & receipt button styles
│   │   │   ├── FeeStatusOverviewTable.jsx   # Staff student fee status filters, search & table
│   │   │   ├── FeeStatusOverviewTable.css   # Overview header, status filter pills, badges & table styles
│   │   │   └── feePdfExports.js             # Printable PDF receipt & staff fee status report generators
│   │   ├── Home/                            # Public college landing page
│   │   ├── Leadership/                      # College leadership & faculty directory
│   │   ├── Manager/                         # Live exam portal & manager screen modules
│   │   ├── PostGraduationStayDetails/       # Campus stay scheduling & family count form
│   │   ├── SemesterAssignments/             # Semester assignment management screen & styles
│   │   └── StudentDetail/                   # Student registration, directory & PDF export modules
│   │       ├── StudentFormScreen.jsx        # Main registration & admin review form
│   │       ├── StudentFormScreen.css        # Main form layout & control styles
│   │       ├── StudentFormConstants.js      # Form options, age/batch helpers & initial/reset state
│   │       ├── StudentPhoneField.jsx        # Searchable dial code & automatic phone validation
│   │       ├── StudentPhoneField.css        # Phone field & dial dropdown styles
│   │       ├── StudentEducationSection.jsx  # Qualification table & college referral input
│   │       ├── StudentEducationSection.css  # Qualification table styles
│   │       ├── FilterableSelect.jsx         # Searchable dropdown component
│   │       ├── StudentDirectoryTable.jsx    # Directory table, filters & single-line actions
│   │       ├── StudentDirectoryTable.css    # Directory table & action button styles
│   │       └── StudentDirectoryPdfExport.js # Directory & single-student profile PDF generator
│   ├── utils/
│   │   ├── api.js                           # In-memory token wrapper, FormData boundary safety & apiFetchBlob()
│   │   ├── courseBatchUtils.js              # Shared course and batch normalization & lookup helpers
│   │   ├── curriculumHelper.js              # Canonical curriculum track, section & semester normalization helpers
│   │   ├── exportUtils.js                   # Client-side export and PDF formatting utilities
│   │   └── studentIdentityUtils.js          # Student roll number, name & identity formatting utilities
│   ├── App.js                               # Main router, role-based access guard & layout shell
│   ├── App.css                              # Global styles, sticky header & footer rules
│   └── index.js                             # React DOM entry point
├── server.js                                # Root HTTP server (local) & request handler exported to Vercel
├── vercel.json                              # Vercel build, serverless function & /api/* rewrite configuration
└── package.json                             # Project dependencies and npm scripts
```

---

## 📄 Managing Course PDFs, Print Stylesheets & Batch Photos

### Course Prospectus & Application PDFs
* Store PDF files inside `public/documents/` (e.g., `CBC-Prospectus.pdf`, `CBC-Application-Form.pdf`, `Bible Training Course (BTC).pdf`, and course-specific prospectus/application PDFs).
* `src/screens/Courses/CoursesScreen.jsx` automatically builds **View** (opens in a new browser tab) and **Download PDF** links for **BTC**, **D.Th**, **B.Th**, **M.Div / M.Min**, and **M.Th**.

### Print Stylesheets (`public/`)
* Dedicated print stylesheets (`public/StudentDirectoryPrint.css`, `public/CampusAccommodationPrint.css`, and `public/ExamReportPrint.css`) live under `public/` to keep printed pages and browser print-to-PDF exports clean and well-proportioned.

### Adding New Batch Pictures (Zero Code Edits)
The **Batches** page (`src/screens/Batches/BatchesScreen.jsx`) uses Webpack's `require.context()` in `src/assets/images/index.js` to scan `src/assets/images/batches/` automatically:
1. Create a folder following the `batch-<number>` naming convention (e.g., `src/assets/images/batches/batch-11/`).
2. Place one or more `.jpg`, `.jpeg`, `.png`, `.webp`, or `.gif` images inside it.
3. **11th Batch** automatically appears at the top of the dropdown filter and renders its gallery with no `.js`/`.jsx` changes required.

---

## ⚙️ Local Setup & Running the App

### Prerequisites
* **Node.js** (v18+ recommended) and **npm**
* **PostgreSQL** database instance (local pgAdmin or cloud PostgreSQL connection string)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the project root (`cbc-students--manager/.env`) with your PostgreSQL and JWT settings:
```env
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>
JWT_SECRET=your_jwt_secret_key
PORT=5000
```

*(Optional: If using SMTP for email OTP, prayer request alerts, or faculty document batch emails, also include `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, and `PRAYER_REQUEST_EMAIL`.)*

### 3. Start Backend & Frontend Servers
Run the Node.js API server (automatically initializes PostgreSQL tables and migrations via `backend/db.js`):
```bash
node server.js
```

In a second terminal, start the React development server:
```bash
npm start
```
