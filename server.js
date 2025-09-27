const express = require("express");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");
const pdf = require("pdf-parse");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const ExcelJS = require("exceljs");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.static("public"));
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`🌐 [SERVER] ${req.method} ${req.url} - ${new Date().toISOString()}`);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log("📤 [SERVER] Request body:", req.body);
  }
  next();
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "./uploads";
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = [".txt", ".pdf"];
    const fileExt = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(fileExt)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only .txt and .pdf files are allowed."));
    }
  },
});

// Initialize SQLite database
const db = new sqlite3.Database("./screening.db");

// Create tables
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS job_descriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      content TEXT,
      required_skills TEXT,
      experience_years INTEGER,
      education TEXT,
      location TEXT,
      keywords TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT,
      content TEXT,
      email TEXT,
      name TEXT,
      phone TEXT,
      skills TEXT,
      experience_years INTEGER,
      education TEXT,
      location TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS screening_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jd_id INTEGER,
      resume_id INTEGER,
      score INTEGER,
      matched_skills TEXT,
      score_breakdown TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (jd_id) REFERENCES job_descriptions (id),
      FOREIGN KEY (resume_id) REFERENCES resumes (id)
    )
  `);
});

// Synonyms map for tech skills
const synonymsMap = {
  javascript: ["js", "node.js", "nodejs", "react", "angular", "vue"],
  "c#": [".net", "dotnet", ".net core", "asp.net", "c-sharp"],
  python: ["django", "flask", "fastapi", "pandas", "numpy"],
  java: ["spring", "hibernate", "maven", "gradle"],
  microservices: ["service-oriented", "soa", "distributed systems"],
  database: ["sql", "mysql", "postgresql", "mongodb", "nosql"],
  cloud: ["aws", "azure", "gcp", "google cloud", "amazon web services"],
  devops: ["ci/cd", "docker", "kubernetes", "jenkins", "automation"],
  frontend: ["html", "css", "bootstrap", "sass", "less"],
  backend: ["api", "rest", "graphql", "server-side"],
};

// Helper function to normalize and expand skills
function expandSkills(skills) {
  const normalizedSkills = skills
    .toLowerCase()
    .split(/[,\s]+/)
    .filter((s) => s.length > 0);
  const expandedSkills = new Set(normalizedSkills);

  normalizedSkills.forEach((skill) => {
    Object.entries(synonymsMap).forEach(([mainSkill, synonyms]) => {
      if (synonyms.includes(skill) || skill.includes(mainSkill)) {
        expandedSkills.add(mainSkill);
        synonyms.forEach((syn) => expandedSkills.add(syn));
      }
    });
  });

  return Array.from(expandedSkills);
}

// Text parsing functions
function parseJobDescription(content) {
  const lines = content.toLowerCase().split("\n");
  const skills = [];
  let experienceYears = 0;
  const education = [];
  const keywords = [];
  let location = "";

  // Extract skills (look for common patterns)
  const skillPatterns = [
    /(?:skills?|technologies?|tools?)[:\-\s]*(.*)/gi,
    /(?:required|must have|essential)[:\-\s]*(.*)/gi,
    /(?:experience (?:with|in))[:\-\s]*(.*)/gi,
  ];

  skillPatterns.forEach((pattern) => {
    const matches = content.match(pattern);
    if (matches) {
      matches.forEach((match) => {
        const extracted = match.split(/[,;]/);
        skills.push(
          ...extracted.map((s) => s.trim()).filter((s) => s.length > 2)
        );
      });
    }
  });

  // Extract experience years
  const expMatch = content.match(
    /(\d+)[\+\-\s]*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)/i
  );
  if (expMatch) {
    experienceYears = parseInt(expMatch[1]);
  }

  // Extract education requirements
  const eduPatterns = [
    "bachelor",
    "master",
    "phd",
    "degree",
    "diploma",
    "certification",
  ];
  eduPatterns.forEach((pattern) => {
    if (content.toLowerCase().includes(pattern)) {
      education.push(pattern);
    }
  });

  // Extract location
  const locationMatch = content.match(
    /(?:location|based in|office)[:\-\s]*([^\n,]+)/i
  );
  if (locationMatch) {
    location = locationMatch[1].trim();
  }

  // Extract general keywords
  const commonKeywords = content
    .toLowerCase()
    .split(/\W+/)
    .filter((word) => word.length > 3)
    .slice(0, 20);

  return {
    required_skills: skills.join(", "),
    experience_years: experienceYears,
    education: education.join(", "),
    location: location,
    keywords: commonKeywords.join(", "),
  };
}

function parseResume(content, filename) {
  const lines = content.split("\n");
  let name = "";
  let email = "";
  let phone = "";
  const skills = [];
  let experienceYears = 0;
  const education = [];
  let location = "";

  // Extract email
  const emailMatch = content.match(/[\w\.-]+@[\w\.-]+\.\w+/);
  if (emailMatch) {
    email = emailMatch[0];
  }

  // Extract phone
  const phoneMatch = content.match(
    /(?:\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/
  );
  if (phoneMatch) {
    phone = phoneMatch[0];
  }

  // Extract name (usually in first few lines)
  const firstLines = lines.slice(0, 5);
  for (const line of firstLines) {
    const cleanLine = line.trim();
    if (
      cleanLine.length > 0 &&
      !cleanLine.includes("@") &&
      !cleanLine.match(/\d{3}/)
    ) {
      if (
        cleanLine.split(" ").length >= 2 &&
        cleanLine.split(" ").length <= 4
      ) {
        name = cleanLine;
        break;
      }
    }
  }

  // Extract skills
  const skillSections = content.match(
    /(?:skills?|technologies?|tools?)[:\-\s]*([\s\S]*?)(?:\n\s*\n|$)/gi
  );
  if (skillSections) {
    skillSections.forEach((section) => {
      const extracted = section.split(/[,\n•\-]/);
      skills.push(
        ...extracted.map((s) => s.trim()).filter((s) => s.length > 2)
      );
    });
  }

  // Calculate experience years (look for date ranges)
  const dateRanges = content.match(/\b(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}\b/g);
  if (dateRanges) {
    let totalYears = 0;
    dateRanges.forEach((range) => {
      const years = range.match(/\b(19|20)\d{2}\b/g);
      if (years && years.length === 2) {
        totalYears += parseInt(years[1]) - parseInt(years[0]);
      }
    });
    experienceYears = totalYears;
  }

  // Extract education
  const eduPatterns = [
    "bachelor",
    "master",
    "phd",
    "degree",
    "diploma",
    "university",
    "college",
  ];
  eduPatterns.forEach((pattern) => {
    if (content.toLowerCase().includes(pattern)) {
      education.push(pattern);
    }
  });

  // Extract location (look for city, state patterns)
  const locationMatch = content.match(
    /([A-Z][a-z]+,\s*[A-Z]{2})|([A-Z][a-z]+\s*[A-Z][a-z]+)/
  );
  if (locationMatch) {
    location = locationMatch[0];
  }

  return {
    filename: filename,
    name: name || "Unknown",
    email: email,
    phone: phone,
    skills: skills.join(", "),
    experience_years: experienceYears,
    education: education.join(", "),
    location: location,
  };
}

// Scoring algorithm
function calculateScore(jd, resume) {
  let score = 0;
  const breakdown = {};
  const matchedSkills = [];

  // Expand skills for better matching
  const jdSkills = expandSkills(jd.required_skills || "");
  const resumeSkills = expandSkills(resume.skills || "");

  // Skills matching (60% weight)
  let skillsScore = 0;
  jdSkills.forEach((skill) => {
    if (
      resumeSkills.some(
        (rSkill) => rSkill.includes(skill) || skill.includes(rSkill)
      )
    ) {
      skillsScore += 1;
      matchedSkills.push(skill);
    }
  });

  if (jdSkills.length > 0) {
    skillsScore = (skillsScore / jdSkills.length) * 60;
  }
  breakdown.skills = Math.round(skillsScore);

  // Experience matching (25% weight)
  let expScore = 0;
  if (jd.experience_years && resume.experience_years) {
    if (resume.experience_years >= jd.experience_years) {
      expScore = 25;
    } else {
      expScore = (resume.experience_years / jd.experience_years) * 25;
    }
  } else if (resume.experience_years > 0) {
    expScore = 15; // Some experience is better than none
  }
  breakdown.experience = Math.round(expScore);

  // Education matching (10% weight)
  let eduScore = 0;
  if (jd.education && resume.education) {
    const jdEdu = jd.education.toLowerCase();
    const resumeEdu = resume.education.toLowerCase();
    if (resumeEdu.includes("master") || resumeEdu.includes("phd")) {
      eduScore = 10;
    } else if (resumeEdu.includes("bachelor") || resumeEdu.includes("degree")) {
      eduScore = 8;
    } else if (
      resumeEdu.includes("diploma") ||
      resumeEdu.includes("certificate")
    ) {
      eduScore = 5;
    }
  }
  breakdown.education = eduScore;

  // Keywords matching (5% weight)
  let keywordScore = 0;
  if (jd.keywords && resume.skills) {
    const jdKeywords = jd.keywords.toLowerCase().split(", ");
    const resumeText = (resume.skills + " " + resume.content).toLowerCase();
    const matchedKeywords = jdKeywords.filter((keyword) =>
      resumeText.includes(keyword)
    );
    keywordScore = (matchedKeywords.length / jdKeywords.length) * 5;
  }
  breakdown.keywords = Math.round(keywordScore);

  score = skillsScore + expScore + eduScore + keywordScore;

  return {
    score: Math.round(Math.min(score, 100)),
    matched_skills: matchedSkills.join(", "),
    breakdown: breakdown,
  };
}

// API Routes

// Upload job description
app.post("/upload-jd", upload.single("jobDescription"), async (req, res) => {
  console.log("🚀 [SERVER] Job description upload request received");
  console.log("📁 [SERVER] File info:", {
    originalname: req.file?.originalname,
    size: req.file?.size,
    mimetype: req.file?.mimetype
  });
  console.log("📝 [SERVER] Title:", req.body.title);

  try {
    if (!req.file) {
      console.log("❌ [SERVER] No file uploaded");
      return res.status(400).json({ error: "No file uploaded" });
    }

    let content = "";
    const filePath = req.file.path;
    const title = req.body.title || "Job Description";

    console.log("📄 [SERVER] Processing file:", req.file.originalname);
    console.log("📄 [SERVER] File extension:", path.extname(req.file.originalname).toLowerCase());

    if (path.extname(req.file.originalname).toLowerCase() === ".pdf") {
      console.log("📄 [SERVER] Processing PDF file...");
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdf(dataBuffer);
      content = pdfData.text;
      console.log("📄 [SERVER] PDF content length:", content.length);
    } else {
      console.log("📄 [SERVER] Processing text file...");
      content = fs.readFileSync(filePath, "utf8");
      console.log("📄 [SERVER] Text content length:", content.length);
    }

    console.log("🔍 [SERVER] Parsing job description...");
    const parsed = parseJobDescription(content);
    console.log("📊 [SERVER] Parsed data:", {
      required_skills: parsed.required_skills?.substring(0, 100) + "...",
      experience_years: parsed.experience_years,
      education: parsed.education,
      location: parsed.location
    });

    console.log("💾 [SERVER] Saving to database...");
    db.run(
      `INSERT INTO job_descriptions (title, content, required_skills, experience_years, education, location, keywords) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        content,
        parsed.required_skills,
        parsed.experience_years,
        parsed.education,
        parsed.location,
        parsed.keywords,
      ],
      function (err) {
        if (err) {
          console.error("❌ [SERVER] Database error:", err);
          return res.status(500).json({ error: "Database error" });
        }

        console.log("✅ [SERVER] Job description saved with ID:", this.lastID);
        
        // Clean up uploaded file
        try {
          fs.unlinkSync(filePath);
          console.log("🗑️ [SERVER] Uploaded file cleaned up");
        } catch (cleanupErr) {
          console.warn("⚠️ [SERVER] Failed to clean up file:", cleanupErr.message);
        }

        const response = {
          id: this.lastID,
          message: "Job description uploaded successfully",
          parsed: parsed,
        };
        console.log("📤 [SERVER] Sending response:", response);
        res.json(response);
      }
    );
  } catch (error) {
    console.error("💥 [SERVER] Job description upload error:", error);
    console.error("💥 [SERVER] Error stack:", error.stack);
    res.status(500).json({ error: "Error processing job description" });
  }
});

// Upload resumes
app.post("/upload-resumes", upload.array("resumes"), async (req, res) => {
  console.log("🚀 [SERVER] Resume upload request received");
  console.log("📁 [SERVER] Files count:", req.files?.length || 0);
  console.log("📁 [SERVER] Files info:", req.files?.map(f => ({
    originalname: f.originalname,
    size: f.size,
    mimetype: f.mimetype
  })));

  try {
    if (!req.files || req.files.length === 0) {
      console.log("❌ [SERVER] No files uploaded");
      return res.status(400).json({ error: "No files uploaded" });
    }

    const results = [];
    const duplicates = [];

    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i];
      console.log(`📄 [SERVER] Processing file ${i + 1}/${req.files.length}:`, file.originalname);

      let content = "";
      const filePath = file.path;

      if (path.extname(file.originalname).toLowerCase() === ".pdf") {
        console.log("📄 [SERVER] Processing PDF file...");
        const dataBuffer = fs.readFileSync(filePath);
        const pdfData = await pdf(dataBuffer);
        content = pdfData.text;
        console.log("📄 [SERVER] PDF content length:", content.length);
      } else {
        console.log("📄 [SERVER] Processing text file...");
        content = fs.readFileSync(filePath, "utf8");
        console.log("📄 [SERVER] Text content length:", content.length);
      }

      console.log("🔍 [SERVER] Parsing resume...");
      const parsed = parseResume(content, file.originalname);
      parsed.content = content;
      console.log("📊 [SERVER] Parsed resume data:", {
        name: parsed.name,
        email: parsed.email,
        skills: parsed.skills?.substring(0, 50) + "...",
        experience_years: parsed.experience_years
      });

      // Check for duplicates
      console.log("🔍 [SERVER] Checking for duplicates...");
      const existingResume = await new Promise((resolve, reject) => {
        db.get(
          "SELECT id FROM resumes WHERE email = ? OR (name = ? AND phone = ?)",
          [parsed.email, parsed.name, parsed.phone],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          }
        );
      });

      if (existingResume && (parsed.email || (parsed.name && parsed.phone))) {
        console.log("🔄 [SERVER] Duplicate found:", parsed.filename);
        duplicates.push(parsed.filename);
      } else {
        console.log("💾 [SERVER] Saving new resume to database...");
        await new Promise((resolve, reject) => {
          db.run(
            `INSERT INTO resumes (filename, content, name, email, phone, skills, experience_years, education, location) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              parsed.filename,
              parsed.content,
              parsed.name,
              parsed.email,
              parsed.phone,
              parsed.skills,
              parsed.experience_years,
              parsed.education,
              parsed.location,
            ],
            function (err) {
              if (err) {
                console.error("❌ [SERVER] Database error for resume:", err);
                reject(err);
              } else {
                console.log("✅ [SERVER] Resume saved with ID:", this.lastID);
                results.push({ id: this.lastID, filename: parsed.filename });
                resolve();
              }
            }
          );
        });
      }

      // Clean up uploaded file
      try {
        fs.unlinkSync(filePath);
        console.log("🗑️ [SERVER] Uploaded file cleaned up");
      } catch (cleanupErr) {
        console.warn("⚠️ [SERVER] Failed to clean up file:", cleanupErr.message);
      }
    }

    const response = {
      uploaded: results,
      duplicates: duplicates,
      message: `${results.length} resumes uploaded successfully`,
    };
    console.log("📤 [SERVER] Sending response:", response);
    res.json(response);
  } catch (error) {
    console.error("💥 [SERVER] Resume upload error:", error);
    console.error("💥 [SERVER] Error stack:", error.stack);
    res.status(500).json({ error: "Error processing resumes" });
  }
});

// Screen resumes against job description
app.post("/screen", (req, res) => {
  console.log("🚀 [SERVER] Screening request received");
  const { jdId, minScore = 0, location = "", minExperience = 0 } = req.body;
  console.log("📋 [SERVER] Screening parameters:", { jdId, minScore, location, minExperience });

  // Get job description
  console.log("🔍 [SERVER] Fetching job description with ID:", jdId);
  db.get("SELECT * FROM job_descriptions WHERE id = ?", [jdId], (err, jd) => {
    if (err) {
      console.error("❌ [SERVER] Database error fetching JD:", err);
      return res.status(500).json({ error: "Database error" });
    }
    if (!jd) {
      console.log("❌ [SERVER] Job description not found for ID:", jdId);
      return res.status(404).json({ error: "Job description not found" });
    }
    console.log("✅ [SERVER] Job description found:", jd.title);

    // Get all resumes
    let resumeQuery = "SELECT * FROM resumes WHERE 1=1";
    const params = [];

    if (location) {
      resumeQuery += " AND location LIKE ?";
      params.push(`%${location}%`);
      console.log("📍 [SERVER] Location filter applied:", location);
    }

    if (minExperience > 0) {
      resumeQuery += " AND experience_years >= ?";
      params.push(minExperience);
      console.log("👔 [SERVER] Experience filter applied:", minExperience);
    }

    console.log("🔍 [SERVER] Fetching resumes with query:", resumeQuery);
    console.log("🔍 [SERVER] Query parameters:", params);

    db.all(resumeQuery, params, (err, resumes) => {
      if (err) {
        console.error("❌ [SERVER] Database error fetching resumes:", err);
        return res.status(500).json({ error: "Database error" });
      }

      console.log("📊 [SERVER] Found resumes:", resumes.length);
      const results = [];

      // Clear previous screening results for this JD
      console.log("🗑️ [SERVER] Clearing previous screening results for JD:", jdId);
      db.run("DELETE FROM screening_results WHERE jd_id = ?", [jdId]);

      console.log("🔍 [SERVER] Starting resume scoring...");
      resumes.forEach((resume, index) => {
        console.log(`📄 [SERVER] Scoring resume ${index + 1}/${resumes.length}:`, resume.filename);
        const scoring = calculateScore(jd, resume);
        console.log(`📊 [SERVER] Score for ${resume.filename}:`, scoring.score);

        if (scoring.score >= minScore) {
          console.log(`✅ [SERVER] Resume ${resume.filename} meets minimum score (${scoring.score} >= ${minScore})`);
          const result = {
            resumeId: resume.id,
            filename: resume.filename,
            name: resume.name,
            email: resume.email,
            score: scoring.score,
            matchedSkills: scoring.matched_skills,
            experienceYears: resume.experience_years,
            education: resume.education,
            location: resume.location,
            breakdown: scoring.breakdown,
          };

          results.push(result);

          // Save to database
          db.run(
            "INSERT INTO screening_results (jd_id, resume_id, score, matched_skills, score_breakdown) VALUES (?, ?, ?, ?, ?)",
            [
              jdId,
              resume.id,
              scoring.score,
              scoring.matched_skills,
              JSON.stringify(scoring.breakdown),
            ]
          );
        } else {
          console.log(`❌ [SERVER] Resume ${resume.filename} below minimum score (${scoring.score} < ${minScore})`);
        }
      });

      // Sort by score descending
      results.sort((a, b) => b.score - a.score);
      console.log("📈 [SERVER] Results sorted by score");

      const response = {
        jobTitle: jd.title,
        totalResumes: resumes.length,
        matchingResumes: results.length,
        results: results,
      };
      console.log("📤 [SERVER] Sending screening response:", {
        jobTitle: response.jobTitle,
        totalResumes: response.totalResumes,
        matchingResumes: response.matchingResumes,
        topScores: results.slice(0, 3).map(r => ({ name: r.name, score: r.score }))
      });
      res.json(response);
    });
  });
});

// Get job descriptions
app.get("/job-descriptions", (req, res) => {
  console.log("🚀 [SERVER] Job descriptions request received");
  db.all(
    "SELECT id, title, created_at FROM job_descriptions ORDER BY created_at DESC",
    (err, rows) => {
      if (err) {
        console.error("❌ [SERVER] Database error fetching job descriptions:", err);
        return res.status(500).json({ error: "Database error" });
      }
      console.log("📊 [SERVER] Found job descriptions:", rows?.length || 0);
      console.log("📋 [SERVER] Job descriptions:", rows?.map(jd => ({ id: jd.id, title: jd.title })) || []);
      res.json(rows || []);
    }
  );
});

// Export results as CSV
app.get("/export/csv/:jdId", (req, res) => {
  const jdId = req.params.jdId;

  const query = `
    SELECT 
      r.name, r.email, r.filename, r.experience_years, r.education, r.location,
      sr.score, sr.matched_skills, sr.score_breakdown
    FROM screening_results sr
    JOIN resumes r ON sr.resume_id = r.id
    WHERE sr.jd_id = ?
    ORDER BY sr.score DESC
  `;

  db.all(query, [jdId], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }

    const csvWriter = createCsvWriter({
      path: "./temp_export.csv",
      header: [
        { id: "name", title: "Name" },
        { id: "email", title: "Email" },
        { id: "filename", title: "Resume File" },
        { id: "score", title: "Score" },
        { id: "matched_skills", title: "Matched Skills" },
        { id: "experience_years", title: "Experience (Years)" },
        { id: "education", title: "Education" },
        { id: "location", title: "Location" },
      ],
    });

    csvWriter
      .writeRecords(rows)
      .then(() => {
        res.download("./temp_export.csv", "screening_results.csv", () => {
          fs.unlinkSync("./temp_export.csv");
        });
      })
      .catch((error) => {
        console.error(error);
        res.status(500).json({ error: "Error generating CSV" });
      });
  });
});

// Export results as Excel
app.get("/export/excel/:jdId", async (req, res) => {
  const jdId = req.params.jdId;

  const query = `
    SELECT 
      r.name, r.email, r.filename, r.experience_years, r.education, r.location,
      sr.score, sr.matched_skills, sr.score_breakdown
    FROM screening_results sr
    JOIN resumes r ON sr.resume_id = r.id
    WHERE sr.jd_id = ?
    ORDER BY sr.score DESC
  `;

  db.all(query, [jdId], async (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Screening Results");

      worksheet.columns = [
        { header: "Name", key: "name", width: 20 },
        { header: "Email", key: "email", width: 30 },
        { header: "Resume File", key: "filename", width: 25 },
        { header: "Score", key: "score", width: 10 },
        { header: "Matched Skills", key: "matched_skills", width: 40 },
        { header: "Experience (Years)", key: "experience_years", width: 15 },
        { header: "Education", key: "education", width: 25 },
        { header: "Location", key: "location", width: 20 },
      ];

      worksheet.addRows(rows);

      // Style the header
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      const buffer = await workbook.xlsx.writeBuffer();

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=screening_results.xlsx"
      );
      res.send(buffer);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Error generating Excel file" });
    }
  });
});

// Get job descriptions
app.get("/job-descriptions", (req, res) => {
  db.all(
    "SELECT id, title, created_at FROM job_descriptions ORDER BY created_at DESC",
    (err, rows) => {
      if (err) {
        console.error("Database error:", err);
        return res.status(500).json({ error: "Database error" });
      }
      res.json(rows || []);
    }
  );
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Resume Screening Tool running on http://localhost:${PORT}`);
});

module.exports = app;
