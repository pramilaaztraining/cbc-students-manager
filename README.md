# CBC Management — Christ Bible College Student & Exam Portal

A full-stack **React.js**, **Node.js**, and **PostgreSQL** web application built for **Christ Bible College (CBC), Bangalore** to manage student admissions, role-based access control, academic evaluations, online examinations, campus accommodation schedules, course prospectuses/application PDFs, and an interactive portal help assistant[cite: 19].

---

## 🚀 Key Features

* **Student Profile Management, Extended Admission Forms & Batch Admissions (`StudentFormScreen`, `StudentPhoneField`, `StudentEducationSection` & `backend/studentDetails.js`):**
  * Supports streamlined registration for **BTC** and dynamically reveals extended Admission Form fields (Date of Birth with `Age > 18` validation, Mother Tongue, Other Languages, Gender, Town/City/District/State/Country/Pin Code address fields, Father's & Mother's Names, Marital Status with dynamic Husband/Wife details, Children count, and Occupation) for **D.Th**, **B.Th**, **M.Min / M.Div**, and **M.Th**[cite: 12, 14, 16, 17, 19].
  * Includes a searchable country dial-code selector (`StudentPhoneField`, defaulting to `IN | +91`) with automatic country-specific digit length limits and validation powered by `libphonenumber-js` (`getExampleNumber`, `validatePhoneNumberLength`, and `isValidPhoneNumber`)[cite: 10].
  * Includes an educational qualification table (`StudentEducationSection` — Degree/Qualification, Institution/Board/University, 4-digit Year, dynamic row add/remove, and required/optional validation) plus *"How did you know about Christ Bible College?"* referral tracking[cite: 16].
  * Enforces mandatory Passport Photo and Supporting Document upload (**Aadhaar Card ID proof or Education Document**) across frontend and backend layers, while keeping Batches 1–7 closed and Batches 8–20 open[cite: 17, 19].
* **Admin-Only "FOR OFFICE USE ONLY" Review Panel (`StudentFormScreen` & `backend/studentDetails.js`):**
  * Displays a dedicated boxed **FOR OFFICE USE ONLY** panel strictly to **Admin** users (`userRole === 'admin'`) for recording application receipt, application fee receipt, student photograph verification, reviewer name, **Approved / Rejected / Pending** decision with date, and remarks—protected by role checks in both the UI and `PUT /api/students/:id/office-use`[cite: 12, 18, 19].
* **Programs & Course Documents (`CoursesScreen`):** Displays all 5 theological programs (**BTC**, **D.Th**, **B.Th**, **M.Div / M.Min**, and **M.Th**) with bilingual English/Telugu notices and side-by-side **View** and **Download PDF** actions for course syllabi, prospectuses, and application forms (`public/documents/`)[cite: 6, 19].
* **CBC Portal Assistant Chatbot (`CbcChatbot` & `backend/chatbot.js`):** Floating bottom-left help assistant supporting quick-question chips, bold Markdown formatting, role-aware live PostgreSQL lookups (admin/faculty statistics and student admission/exam snapshots), and an automatic client-side FAQ fallback for offline/serverless resilience[cite: 19].
* **Role-Based Authentication & Guest Sessions (`backend/auth.js`):** Supports Email + Password login, Email OTP verification, Guest registration sessions with account upgrades, and role-based permissions (`Admin`, `Faculty`, `Student`, `Anonymous/Guest`)[cite: 19].
* **Academic Evaluations & Devotions (`backend/academicEvaluations.js`):** Track professor-subject assignments, exam completion, notes submission, and morning devotion attendance[cite: 19].
* **Online Examination Portal (`backend/examination.js`):** Schedule batch-wise daily exams, administer single-attempt timed tests, auto-grade answers, and store scores in PostgreSQL[cite: 19].
* **Campus Accommodation & Calendar (`backend/campusStay.js`):** Manage arrival/departure windows (minimum 2-hour duration validation) and accompanying family member counts for admitted students and staff[cite: 19].
* **Dynamic Batch-Wise Photo Gallery (`BatchesScreen`):** Automatically scans `src/assets/images/batches/batch-<number>/` folders via Webpack `require.context()`, builds a sorted dropdown menu, and opens full-screen lightbox previews with zero code edits for future batches[cite: 19].
* **Directory Filtering, Printable PDF Exports & Report Utilities (`StudentDirectoryTable`, `StudentDirectoryPdfExport` & `exportUtils.js`):** Filter registered students by search term, batch, and course; trigger single-line batch admission/updates, edit, or delete actions; and export formatted directory tables or individual student profiles as PDFs[cite: 12, 13, 14, 19].
* **Vercel Serverless & Local Node Support (`server.js`, `api/index.js` & `vercel.json`):** Runs as a standalone HTTP server locally (`node server.js`) and as a unified Serverless Function on Vercel (`api/index.js`)[cite: 6, 19].

---

## 📂 Project Structure

```text
cbc-students--manager/
├── api/
│   └── index.js                          # Vercel Serverless Function wrapper forwarding /api/* to root server.js
├── backend/                              # Modular Node.js + PostgreSQL API route handlers
│   ├── academicEvaluations.js            # Professors, subjects, evaluations & morning devotions
│   ├── auth.js                           # JWT auth, OTP verification, guest sessions & RBAC
│   ├── campusStay.js                     # Campus accommodation & calendar CRUD
│   ├── chatbot.js                        # Rule-based + live PostgreSQL chatbot endpoint (POST /api/chatbot)
│   ├── db.js                             # PostgreSQL connection pool, table migrations & seed data
│   ├── examination.js                    # Exam schedules, question banks & auto-graded submissions
│   └── studentDetails.js                 # Student registration, validation, file uploads, Office Use & batch admission
├── public/
│   └── documents/                        # Downloadable & viewable PDFs (prospectuses, application forms & BTC guide)
├── src/
│   ├── assets/
│   │   └── images/
│   │       ├── index.js                  # Central image hub & Webpack require.context() auto-loader for batches
│   │       ├── CBC Logo.jpeg             # Official Christ Bible College logo
│   │       └── batches/                  # Auto-detected batch photo folders (batch-1/ ... batch-10/)
│   ├── components/                       # Reusable UI components
│   │   ├── CbcChatbot.jsx                # Floating CBC Portal Assistant with live API + offline FAQ fallback
│   │   ├── CbcChatbot.css                # Chatbot dialog, bubble, suggestion chip & mobile styles
│   │   ├── FlashAnnouncement.jsx         # Live database-driven announcement ticker
│   │   ├── FloatingSocialBar.jsx         # Right-edge social & contact quick links
│   │   ├── Header.jsx                    # CBC Manager screen switcher tabs
│   │   ├── Login.jsx                     # Password, OTP & Guest login screen
│   │   └── Navbar.jsx                    # Top public & CBC Manager navigation bar
│   ├── context/                          # React authentication & session context providers
│   ├── DB_Scripts/                       # PostgreSQL schema, seed/batch scripts & role update scripts
│   │   ├── Batch_8_Inserts.sql           # Batch 8 student insert script
│   │   ├── Batch_9_Inserts.sql           # Batch 9 student insert script
│   │   └── Update_User_Roles.sql         # User role update script
│   ├── screens/                          # Application pages & manager modules
│   │   ├── AcademicEvaluations/          # Subject & devotion evaluation management
│   │   ├── Batches/                      # Batch-wise photo gallery & dropdown filter
│   │   ├── Contact/                      # Campus address, phone/WhatsApp & social contact details
│   │   ├── Courses/                      # Theological courses (BTC, D.Th, B.Th, M.Div/M.Min, M.Th) + PDF actions
│   │   ├── Donate/                       # Ministry contribution details
│   │   ├── ExaminationScoreScreen/       # Exam enablement, test-taking & score records
│   │   ├── Home/                         # Public college landing page
│   │   ├── Leadership/                   # College leadership & faculty directory
│   │   ├── PostGraduationStayDetails/    # Campus stay scheduling & family count form
│   │   └── StudentDetail/                # Student registration, directory & PDF export modules
│   │       ├── StudentFormScreen.jsx     # Main registration & admin review form
│   │       ├── StudentFormScreen.css     # Main form layout & control styles
│   │       ├── StudentFormConstants.js   # Form options, age/batch helpers & initial/reset state
│   │       ├── StudentPhoneField.jsx     # Searchable dial code & automatic phone validation
│   │       ├── StudentPhoneField.css     # Phone field & dial dropdown styles
│   │       ├── StudentEducationSection.jsx # Qualification table & college referral input
│   │       ├── StudentEducationSection.css # Qualification table styles
│   │       ├── FilterableSelect.jsx      # Searchable dropdown component
│   │       ├── StudentDirectoryTable.jsx # Directory table, filters & single-line actions
│   │       ├── StudentDirectoryTable.css # Directory table & action button styles
│   │       └── StudentDirectoryPdfExport.js # Directory & single-student profile PDF generator
│   ├── utils/
│   │   ├── api.js                        # Shared fetch wrapper & safe JSON parser
│   │   └── exportUtils.js                # Client-side PDF export utilities
│   ├── App.js                            # Main router, role-based access guard & layout shell
│   ├── App.css                           # Global styles, sticky header & footer rules
│   └── index.js                          # React DOM entry point
├── server.js                             # Root HTTP server (local) & request handler exported to Vercel
├── vercel.json                           # Vercel build, serverless function & /api/* rewrite configuration
└── package.json                          # Project dependencies and npm scripts
```[cite: 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]

---

## 📄 Managing Course PDFs & Adding Batch Photos

### Course Prospectus & Application PDFs
* Store PDF files inside `public/documents/` (e.g., `CBC-Prospectus.pdf`, `CBC-Application-Form.pdf`, `Bible Training Course (BTC).pdf`, and course-specific prospectus/application PDFs)[cite: 6, 19].
* `src/screens/Courses/CoursesScreen.jsx` automatically builds **View** (opens in a new browser tab) and **Download PDF** links for **BTC**, **D.Th**, **B.Th**, **M.Div / M.Min**, and **M.Th**[cite: 19].

### Adding New Batch Pictures (Zero Code Edits)
The **Batches** page (`src/screens/Batches/BatchesScreen.jsx`) uses Webpack's `require.context()` in `src/assets/images/index.js` to scan `src/assets/images/batches/` automatically[cite: 19]:
1. Create a folder following the `batch-<number>` naming convention (e.g., `src/assets/images/batches/batch-11/`)[cite: 19].
2. Place one or more `.jpg`, `.jpeg`, `.png`, `.webp`, or `.gif` images inside it[cite: 19].
3. **11th Batch** automatically appears at the top of the dropdown filter and renders its gallery with no `.js`/`.jsx` changes required[cite: 19].

---

## ⚙️ Local Setup & Running the App

### Prerequisites
* **Node.js** (v18+ recommended) and **npm**[cite: 19]
* **PostgreSQL** database instance (local pgAdmin or cloud PostgreSQL connection string)[cite: 19]

### 1. Install Dependencies
```bash
npm install
```[cite: 19]

### 2. Configure Environment Variables
Create a `.env` file in the project root (`cbc-students--manager/.env`) with your PostgreSQL and JWT settings[cite: 19]:
```env
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>
JWT_SECRET=your_jwt_secret_key
PORT=5000
```[cite: 19]

*(Optional: If using SMTP for email OTP delivery, also include `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`.)*

### 3. Start Backend & Frontend Servers
Run the Node.js API server (automatically initializes PostgreSQL tables and migrations via `backend/db.js`)[cite: 19]:
```bash
node server.js
```[cite: 19]

In a second terminal, start the React development server:
```bash
npm start