# CBC-BTC Manager

A modern React application built for **Christ Bible College (CBC), Bangalore** to manage student academic records, course evaluations, campus stay schedules, and batch-wise photo galleries.

---

## 🚀 Key Features

* **Dynamic Batch-Wise Photo Gallery:** Automatically detects batch folders (`batch-1`, `batch-2`, ..., `batch-10`, and beyond), builds a filterable dropdown menu, and displays full-screen lightbox photo previews with zero code changes needed for future batches.
* **Student Profile Management:** Create, edit, search, and delete student profiles complete with photo uploads, phone numbers, and district details.
* **PDF Report Generation:** Export detailed student directory lists into professionally formatted PDFs using `jsPDF` and `jspdf-autotable`.
* **Academic Evaluations & Exam Scores:** Track detailed subject evaluations, examination scores, and progress across multiple departments.
* **Stay & Calendar Management:** Monitor student post-graduation stay windows with date filters and scheduling views.
* **Sticky Navigation Layout:** Features a pinned, multi-tier sticky header (College Navbar, Announcement Ticker, and Manager Sub-tabs) for seamless navigation while scrolling.

---

## 📂 Project Structure

```text
src/
├── assets/
│   └── images/
│       ├── index.js                      # Central image hub & auto-loader (require.context) for batches
│       ├── CBC Logo.jpeg                 # Official Christ Bible College logo
│       └── batches/                      # Batch-wise image folders (auto-detected by the app)
│           ├── batch-1/                  # 1st Batch photos
│           ├── batch-2/                  # 2nd Batch photos
│           ├── ...
│           └── batch-10/                 # 10th Batch photos
├── components/                           # Reusable UI elements (Navbar, Header, Footer, FlashAnnouncement, FloatingSocialBar)
├── DB_Scripts/                           # Database setup and SQL scripts
├── screens/                              # Page views
│   ├── AcademicEvaluations/              # Academic evaluation records
│   ├── Batches/                          # Batch-wise photo gallery & dropdown filter
│   │   ├── BatchesScreen.jsx
│   │   └── BatchesScreen.css
│   ├── Contact/                          # Contact & campus location details
│   ├── Courses/                          # Bible training courses overview
│   ├── ExaminationScoreScreen/           # Student exam scores management
│   ├── Home/                             # Public landing page
│   ├── Leadership/                       # College leadership & faculty
│   ├── Login/                            # Staff/student authentication view
│   ├── PostGraduationStayDetails/        # Stay calendar & scheduling
│   └── StudentDetail/                    # Student registration & directory form
├── utils/
│   ├── api.js                            # API request helper
│   └── exportUtils.js                    # PDF export utilities
├── App.js                                # Main application state, authentication guard, and screen router
├── App.css                               # Global layout, footer styles, and sticky container rules
├── index.js                              # React application entry point
└── index.css                             # Base styles and CSS resets
```

---

## 🖼️ How to Add New Batch Pictures (Zero Code Edits)

The **Batches** page (`src/screens/Batches/BatchesScreen.jsx`) uses Webpack's `require.context()` in `src/assets/images/index.js` to automatically scan `src/assets/images/batches/` at build/dev time.

1. **Existing Batches (`batch-1` to `batch-10`):**
   * Keep each cohort's photos inside its matching folder (`src/assets/images/batches/batch-1/`, `batch-2/`, ..., `batch-10/`).
   * Supported image formats: `.jpg`, `.jpeg`, `.png`, `.webp`, and `.gif`.
2. **Adding Future Batches (`batch-11`, `batch-12`, etc.):**
   * Create a new folder named `batch-11` inside `src/assets/images/batches/` (e.g., `src/assets/images/batches/batch-11/`).
   * Drop one or more images into that folder.
   * **11th Batch** will automatically appear at the top of the dropdown menu and render its gallery—no edits to any `.js` or `.jsx` file are required.

> **Note:** Empty folders are ignored until at least one image is placed inside them, and folder names must follow the `batch-<number>` pattern (e.g., `batch-11`) so the dropdown formats the ordinal label (`11th Batch`) and sorts newest batches first.

---

## ⚙️ Getting Started & Available Scripts

This project was bootstrapped with Create React App. In the project directory, run:

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm start
   ```
   Opens [http://localhost:3000](http://localhost:3000) in your browser and reloads automatically when files change.

3. **Run tests:**
   ```bash
   npm test
   ```
   Launches the test runner in interactive watch mode.

4. **Build for production:**
   ```bash
   npm run build
   ```
   Bundles and optimizes the app into the `build/` folder for deployment.

---

## 🛠️ Technologies Used

* **React.js:** Functional components, Hooks (`useState`, `useEffect`), and `localStorage` session persistence
* **Webpack (`require.context`):** Automatic folder-based batch image discovery
* **jsPDF & jsPDF-AutoTable:** Client-side PDF report generation
* **CSS3:** Sticky positioning, Flexbox, responsive CSS Grid layouts, and lightbox modals
