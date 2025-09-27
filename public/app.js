// Resume Screening Tool - Frontend Logic

class ResumeScreeningApp {
  constructor() {
    this.currentJdId = null;
    this.currentResults = [];
    this.isOffline = !navigator.onLine;
    this.offlineData = this.loadOfflineData();

    this.initializeEventListeners();
    this.loadJobDescriptions();
  }

  initializeEventListeners() {
    // Job Description Upload
    const jdUploadArea = document.getElementById("jdUploadArea");
    const jdFile = document.getElementById("jdFile");
    const jdForm = document.getElementById("jdForm");

    jdUploadArea.addEventListener("click", () => jdFile.click());
    jdUploadArea.addEventListener("dragover", this.handleDragOver.bind(this));
    jdUploadArea.addEventListener("drop", this.handleJdDrop.bind(this));
    jdFile.addEventListener("change", this.handleJdFileSelect.bind(this));
    jdForm.addEventListener("submit", this.handleJdUpload.bind(this));

    // Resume Upload
    const resumeUploadArea = document.getElementById("resumeUploadArea");
    const resumeFiles = document.getElementById("resumeFiles");
    const resumeForm = document.getElementById("resumeForm");

    resumeUploadArea.addEventListener("click", () => resumeFiles.click());
    resumeUploadArea.addEventListener(
      "dragover",
      this.handleDragOver.bind(this)
    );
    resumeUploadArea.addEventListener("drop", this.handleResumeDrop.bind(this));
    resumeFiles.addEventListener(
      "change",
      this.handleResumeFileSelect.bind(this)
    );
    resumeForm.addEventListener("submit", this.handleResumeUpload.bind(this));

    // Screening
    const screeningForm = document.getElementById("screeningForm");
    screeningForm.addEventListener("submit", this.handleScreening.bind(this));

    // Quick action buttons
    document.getElementById("quickAnalyzeBtn").addEventListener("click", () => {
      this.switchToScreenTab();
    });
    document.getElementById("viewResultsBtn").addEventListener("click", () => {
      this.switchToResultsTab();
    });

    // Export buttons
    document
      .getElementById("exportCsv")
      .addEventListener("click", () => this.exportResults("csv"));
    document
      .getElementById("exportExcel")
      .addEventListener("click", () => this.exportResults("excel"));

    // Online/offline handling
    window.addEventListener("online", () => {
      this.isOffline = false;
      this.syncOfflineData();
    });
    window.addEventListener("offline", () => {
      this.isOffline = true;
    });
  }

  handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add("dragover");
  }

  handleJdDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove("dragover");
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      document.getElementById("jdFile").files = files;
    }
  }

  handleResumeDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove("dragover");
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      document.getElementById("resumeFiles").files = files;
    }
  }

  handleJdFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
      this.displayFileInfo("jdStatus", file, "Job Description selected");
    }
  }

  handleResumeFileSelect(e) {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      this.displayFileInfo(
        "resumeStatus",
        files,
        `${files.length} resume(s) selected`
      );
    }
  }

  displayFileInfo(containerId, files, message) {
    const container = document.getElementById(containerId);
    const fileList = Array.isArray(files) ? files : [files];

    container.innerHTML = `
            <div class="alert alert-info">
                <i class="fas fa-file-check"></i> ${message}
                <ul class="mb-0 mt-2">
                    ${fileList
                      .map(
                        (file) =>
                          `<li>${file.name} (${this.formatFileSize(
                            file.size
                          )})</li>`
                      )
                      .join("")}
                </ul>
            </div>
        `;
  }

  formatFileSize(bytes) {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  async handleJdUpload(e) {
    e.preventDefault();
    console.log("🚀 Starting job description upload process...");

    const fileInput = document.getElementById("jdFile");
    const titleInput = document.getElementById("jobTitle");

    console.log("📁 File input:", fileInput.files[0]);
    console.log("📝 Title input:", titleInput.value);

    if (!fileInput.files[0]) {
      console.log("❌ No file selected");
      this.showAlert(
        "jdStatus",
        "Please select a job description file.",
        "danger"
      );
      return;
    }

    const formData = new FormData();
    formData.append("jobDescription", fileInput.files[0]);
    formData.append("title", titleInput.value || "Job Description");

    console.log("📦 FormData created with file:", fileInput.files[0].name);
    console.log("🌐 Online status:", !this.isOffline);

    try {
      this.showLoading("jdStatus", "Uploading job description...");
      this.showStatus("Starting job description upload...", "info");
      console.log("⏳ Showing loading indicator...");

      if (this.isOffline) {
        console.log("📱 Processing offline...");
        this.showStatus("Processing job description offline...", "warning");
        await this.handleOfflineJdUpload(fileInput.files[0], titleInput.value);
      } else {
        console.log("🌐 Making API request to /upload-jd...");
        this.showStatus("Sending job description to server...", "info");
        const response = await fetch("/upload-jd", {
          method: "POST",
          body: formData,
        });

        console.log("📡 Response received:", response.status, response.statusText);
        console.log("📄 Response headers:", Object.fromEntries(response.headers.entries()));

        this.showStatus("Processing job description...", "info");
        const result = await response.json();
        console.log("📊 Response data:", result);

        if (response.ok) {
          console.log("✅ Upload successful, setting currentJdId:", result.id);
          this.currentJdId = result.id;
          this.showStatus("Job description uploaded successfully!", "success");
          this.showAlert(
            "jdStatus",
            "Job description uploaded successfully!",
            "success"
          );
          console.log("🔄 Loading job descriptions...");
          this.showStatus("Loading job descriptions...", "info");
          this.loadJobDescriptions();
          console.log("📋 Displaying parsed JD data...");
          this.displayParsedJd(result.parsed);
          this.showQuickActions(true, false);
        } else {
          console.log("❌ Upload failed:", result.error);
          this.showStatus(`Upload failed: ${result.error}`, "danger");
          throw new Error(result.error || "Upload failed");
        }
      }
      console.log("✅ Job description upload process completed successfully");
      this.hideStatus();
    } catch (error) {
      console.error("💥 JD upload error:", error);
      console.error("💥 Error stack:", error.stack);
      this.showStatus(`Error: ${error.message}`, "danger");
      this.showAlert("jdStatus", `Error: ${error.message}`, "danger");
    }
  }

  async handleOfflineJdUpload(file, title) {
    const content = await this.readFileContent(file);
    const parsed = this.parseJobDescriptionOffline(content);

    const jdData = {
      id: Date.now(),
      title: title || "Job Description",
      content: content,
      ...parsed,
      created_at: new Date().toISOString(),
    };

    this.offlineData.jobDescriptions.push(jdData);
    this.saveOfflineData();

    this.currentJdId = jdData.id;
    this.showAlert("jdStatus", "Job description processed offline!", "success");
    this.loadJobDescriptions();
    this.displayParsedJd(parsed);
  }

  async handleResumeUpload(e) {
    e.preventDefault();
    console.log("🚀 Starting resume upload process...");

    const fileInput = document.getElementById("resumeFiles");
    console.log("📁 Files selected:", fileInput.files.length);

    if (!fileInput.files.length) {
      console.log("❌ No files selected");
      this.showAlert("resumeStatus", "Please select resume files.", "danger");
      return;
    }

    const formData = new FormData();
    Array.from(fileInput.files).forEach((file, index) => {
      console.log(`📄 Adding file ${index + 1}:`, file.name, `(${this.formatFileSize(file.size)})`);
      formData.append("resumes", file);
    });

    console.log("📦 FormData created with", fileInput.files.length, "files");
    console.log("🌐 Online status:", !this.isOffline);

    try {
      this.showLoading("resumeStatus", "Processing resumes...");
      this.showProgress(true);
      this.showStatus("Starting resume upload...", "info");
      console.log("⏳ Showing loading and progress indicators...");

      if (this.isOffline) {
        console.log("📱 Processing offline...");
        this.showStatus("Processing resumes offline...", "warning");
        await this.handleOfflineResumeUpload(fileInput.files);
      } else {
        console.log("🌐 Making API request to /upload-resumes...");
        this.showStatus("Sending resumes to server...", "info");
        const response = await fetch("/upload-resumes", {
          method: "POST",
          body: formData,
        });

        console.log("📡 Response received:", response.status, response.statusText);
        console.log("📄 Response headers:", Object.fromEntries(response.headers.entries()));

        this.showStatus("Processing resumes...", "info");
        const result = await response.json();
        console.log("📊 Response data:", result);

        if (response.ok) {
          console.log("✅ Upload successful!");
          console.log("📈 Uploaded:", result.uploaded?.length || 0);
          console.log("🔄 Duplicates:", result.duplicates?.length || 0);
          console.log("❌ Errors:", result.errors?.length || 0);

          let message = `${result.uploaded.length} resumes uploaded successfully!`;

          if (result.duplicates.length > 0) {
            message += ` (${result.duplicates.length} duplicates skipped)`;
          }

          if (result.errors && result.errors.length > 0) {
            message += ` (${result.errors.length} files had errors)`;
          }

          this.showStatus(message, "success");
          this.showAlert("resumeStatus", message, "success");

          if (result.duplicates.length > 0) {
            console.log("⚠️ Showing duplicates warning");
            this.showAlert(
              "resumeStatus",
              `<div class="mt-2"><strong>Duplicates skipped:</strong><br>${result.duplicates.join(
                "<br>"
              )}</div>`,
              "warning"
            );
          }

          if (result.errors && result.errors.length > 0) {
            console.log("❌ Showing errors");
            this.showAlert(
              "resumeStatus",
              `<div class="mt-2"><strong>Errors:</strong><br>${result.errors
                .map((e) => `${e.filename}: ${e.error}`)
                .join("<br>")}</div>`,
              "danger"
            );
          }

          // Show quick actions if JD is uploaded
          if (this.currentJdId) {
            console.log("🎯 Showing quick actions (JD available)");
            this.showQuickActions(true, true);
          } else {
            console.log("ℹ️ No JD uploaded yet, not showing quick actions");
          }
        } else {
          console.log("❌ Upload failed:", result.error);
          this.showStatus(`Upload failed: ${result.error}`, "danger");
          throw new Error(result.error || "Upload failed");
        }
      }

      console.log("✅ Resume upload process completed successfully");
      this.showProgress(false);
      this.hideStatus();
    } catch (error) {
      console.error("💥 Resume upload error:", error);
      console.error("💥 Error stack:", error.stack);
      this.showStatus(`Error: ${error.message}`, "danger");
      this.showAlert("resumeStatus", `Error: ${error.message}`, "danger");
      this.showProgress(false);
    }
  }

  async handleOfflineResumeUpload(files) {
    const resumes = [];
    const duplicates = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const content = await this.readFileContent(file);
      const parsed = this.parseResumeOffline(content, file.name);

      // Check for duplicates
      const isDuplicate = this.offlineData.resumes.some(
        (existing) =>
          (existing.email && existing.email === parsed.email) ||
          (existing.name === parsed.name && existing.phone === parsed.phone)
      );

      if (isDuplicate) {
        duplicates.push(file.name);
      } else {
        const resumeData = {
          id: Date.now() + i,
          ...parsed,
          content: content,
          created_at: new Date().toISOString(),
        };

        this.offlineData.resumes.push(resumeData);
        resumes.push(resumeData);
      }

      // Update progress
      const progress = ((i + 1) / files.length) * 100;
      this.updateProgress(progress);
    }

    this.saveOfflineData();

    this.showAlert(
      "resumeStatus",
      `${resumes.length} resumes processed offline! ${
        duplicates.length ? `(${duplicates.length} duplicates skipped)` : ""
      }`,
      "success"
    );
  }

  async handleScreening(e) {
    e.preventDefault();
    console.log("🚀 Starting resume screening process...");

    const jdId = document.getElementById("jobSelect").value;
    const minScore = parseInt(document.getElementById("minScore").value) || 0;
    const minExperience =
      parseInt(document.getElementById("minExperience").value) || 0;
    const location = document.getElementById("locationFilter").value;

    console.log("📋 Screening parameters:", {
      jdId,
      minScore,
      minExperience,
      location
    });

    if (!jdId) {
      console.log("❌ No job description selected");
      alert("Please select a job description first.");
      return;
    }

    try {
      this.showLoading(".loading-spinner", "Screening resumes...");
      this.showStatus("Starting resume screening...", "info");
      console.log("⏳ Showing loading indicator...");

      if (this.isOffline) {
        console.log("📱 Processing offline screening...");
        this.showStatus("Processing screening offline...", "warning");
        await this.handleOfflineScreening(
          jdId,
          minScore,
          minExperience,
          location
        );
      } else {
        console.log("🌐 Making API request to /screen...");
        this.showStatus("Sending screening request to server...", "info");
        const requestBody = {
          jdId: jdId,
          minScore: minScore,
          minExperience: minExperience,
          location: location,
        };
        console.log("📤 Request body:", requestBody);

        const response = await fetch("/screen", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        });

        console.log("📡 Response received:", response.status, response.statusText);
        console.log("📄 Response headers:", Object.fromEntries(response.headers.entries()));

        this.showStatus("Processing screening results...", "info");
        const result = await response.json();
        console.log("📊 Response data:", result);

        if (response.ok) {
          console.log("✅ Screening successful!");
          console.log("📈 Results:", {
            totalResumes: result.totalResumes,
            matchingResumes: result.matchingResumes,
            jobTitle: result.jobTitle
          });
          this.showStatus(`Screening completed! Found ${result.matchingResumes} matches out of ${result.totalResumes} resumes`, "success");
          this.displayResults(result);
          this.switchToResultsTab();
        } else {
          console.log("❌ Screening failed:", result.error);
          this.showStatus(`Screening failed: ${result.error}`, "danger");
          throw new Error(result.error || "Screening failed");
        }
      }
      console.log("✅ Resume screening process completed successfully");
    } catch (error) {
      console.error("💥 Screening error:", error);
      console.error("💥 Error stack:", error.stack);
      this.showStatus(`Error: ${error.message}`, "danger");
      alert(`Error: ${error.message}`);
    } finally {
      console.log("🔄 Hiding loading indicator...");
      this.hideLoading(".loading-spinner");
      this.hideStatus();
    }
  }

  async handleOfflineScreening(jdId, minScore, minExperience, location) {
    const jd = this.offlineData.jobDescriptions.find((j) => j.id == jdId);
    if (!jd) {
      throw new Error("Job description not found");
    }

    let resumes = this.offlineData.resumes.filter((resume) => {
      if (minExperience > 0 && resume.experience_years < minExperience)
        return false;
      if (
        location &&
        !resume.location.toLowerCase().includes(location.toLowerCase())
      )
        return false;
      return true;
    });

    const results = [];

    resumes.forEach((resume) => {
      const scoring = this.calculateScoreOffline(jd, resume);

      if (scoring.score >= minScore) {
        results.push({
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
        });
      }
    });

    results.sort((a, b) => b.score - a.score);

    const screeningResult = {
      jobTitle: jd.title,
      totalResumes: this.offlineData.resumes.length,
      matchingResumes: results.length,
      results: results,
    };

    this.displayResults(screeningResult);
    this.switchToResultsTab();
  }

  calculateScoreOffline(jd, resume) {
    let score = 0;
    const breakdown = {};
    const matchedSkills = [];

    // Expand skills for better matching
    const jdSkills = this.expandSkills(jd.required_skills || "");
    const resumeSkills = this.expandSkills(resume.skills || "");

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
      expScore = 15;
    }
    breakdown.experience = Math.round(expScore);

    // Education matching (10% weight)
    let eduScore = 0;
    if (jd.education && resume.education) {
      const resumeEdu = resume.education.toLowerCase();
      if (resumeEdu.includes("master") || resumeEdu.includes("phd")) {
        eduScore = 10;
      } else if (
        resumeEdu.includes("bachelor") ||
        resumeEdu.includes("degree")
      ) {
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

  expandSkills(skills) {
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

  parseJobDescriptionOffline(content) {
    const lines = content.toLowerCase().split("\n");
    const skills = [];
    let experienceYears = 0;
    const education = [];
    const keywords = [];
    let location = "";

    // Extract skills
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

  parseResumeOffline(content, filename) {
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

    // Calculate experience years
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

    // Extract location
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

  async readFileContent(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  async loadJobDescriptions() {
    console.log("🔄 Loading job descriptions...");
    try {
      const select = document.getElementById("jobSelect");
      select.innerHTML = '<option value="">Choose Job...</option>';
      console.log("📋 Cleared job select dropdown");

      if (this.isOffline) {
        console.log("📱 Loading offline job descriptions:", this.offlineData.jobDescriptions.length);
        this.offlineData.jobDescriptions.forEach((jd, index) => {
          console.log(`📄 Adding offline JD ${index + 1}:`, jd.title, `(ID: ${jd.id})`);
          const option = document.createElement("option");
          option.value = jd.id;
          option.textContent = jd.title;
          select.appendChild(option);
        });
      } else {
        console.log("🌐 Fetching job descriptions from server...");
        const response = await fetch("/job-descriptions");
        console.log("📡 Response received:", response.status, response.statusText);

        if (!response.ok) {
          console.log("❌ HTTP error:", response.status);
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const contentType = response.headers.get("content-type");
        console.log("📄 Content type:", contentType);
        if (!contentType || !contentType.includes("application/json")) {
          console.log("❌ Response is not JSON");
          throw new Error("Response is not JSON");
        }

        const jobDescriptions = await response.json();
        console.log("📊 Job descriptions received:", jobDescriptions.length);

        jobDescriptions.forEach((jd, index) => {
          console.log(`📄 Adding JD ${index + 1}:`, jd.title, `(ID: ${jd.id})`);
          const option = document.createElement("option");
          option.value = jd.id;
          option.textContent = jd.title;
          select.appendChild(option);
        });
      }
      console.log("✅ Job descriptions loaded successfully");
    } catch (error) {
      console.error("💥 Error loading job descriptions:", error);
      console.error("💥 Error stack:", error.stack);
      // Fallback to offline data if available
      if (this.offlineData.jobDescriptions.length > 0) {
        console.log("🔄 Falling back to offline data...");
        const select = document.getElementById("jobSelect");
        this.offlineData.jobDescriptions.forEach((jd) => {
          const option = document.createElement("option");
          option.value = jd.id;
          option.textContent = jd.title;
          select.appendChild(option);
        });
        console.log("✅ Fallback to offline data completed");
      }
    }
  }

  displayParsedJd(parsed) {
    const container = document.getElementById("jdStatus");
    container.innerHTML += `
            <div class="alert alert-info mt-2">
                <h6><i class="fas fa-info-circle"></i> Parsed Information:</h6>
                <p><strong>Required Skills:</strong> ${
                  parsed.required_skills || "None detected"
                }</p>
                <p><strong>Experience:</strong> ${
                  parsed.experience_years || 0
                } years</p>
                <p><strong>Education:</strong> ${
                  parsed.education || "Not specified"
                }</p>
                <p><strong>Location:</strong> ${
                  parsed.location || "Not specified"
                }</p>
            </div>
        `;
  }

  displayResults(result) {
    this.currentResults = result.results;

    // Update stats
    document.getElementById("totalResumes").textContent = result.totalResumes;
    document.getElementById("matchingResumes").textContent =
      result.matchingResumes;

    const avgScore =
      result.results.length > 0
        ? Math.round(
            result.results.reduce((sum, r) => sum + r.score, 0) /
              result.results.length
          )
        : 0;
    document.getElementById("avgScore").textContent = avgScore;

    const topScore =
      result.results.length > 0
        ? Math.max(...result.results.map((r) => r.score))
        : 0;
    document.getElementById("topScore").textContent = topScore;

    // Update results title and show stats
    document.getElementById(
      "resultsTitle"
    ).textContent = `Results for "${result.jobTitle}"`;
    document.getElementById("resultsStats").style.display = "block";
    document.getElementById("exportButtons").style.display = "block";

    // Update table
    const tbody = document.getElementById("resultsTableBody");

    if (result.results.length === 0) {
      tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center text-muted">
                        <i class="fas fa-exclamation-triangle"></i> No candidates match the specified criteria.
                    </td>
                </tr>
            `;
    } else {
      tbody.innerHTML = result.results
        .map(
          (candidate, index) => `
                <tr>
                    <td><span class="badge bg-primary">${index + 1}</span></td>
                    <td>${candidate.name}</td>
                    <td>${candidate.email || "N/A"}</td>
                    <td>
                        <span class="badge score-badge ${this.getScoreClass(
                          candidate.score
                        )}">
                            ${candidate.score}%
                        </span>
                    </td>
                    <td>
                        <div class="skills-container">
                            ${candidate.matchedSkills
                              .split(", ")
                              .slice(0, 3)
                              .map(
                                (skill) =>
                                  `<span class="skill-tag">${skill}</span>`
                              )
                              .join("")}
                            ${
                              candidate.matchedSkills.split(", ").length > 3
                                ? `<span class="skill-tag">+${
                                    candidate.matchedSkills.split(", ").length -
                                    3
                                  } more</span>`
                                : ""
                            }
                        </div>
                    </td>
                    <td>${candidate.experienceYears || 0} years</td>
                    <td>${candidate.education || "N/A"}</td>
                    <td>${candidate.location || "N/A"}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary" onclick="app.showScoreBreakdown(${index})">
                            <i class="fas fa-chart-pie"></i>
                        </button>
                    </td>
                </tr>
            `
        )
        .join("");
    }
  }

  getScoreClass(score) {
    if (score >= 80) return "score-high";
    if (score >= 60) return "score-medium";
    return "score-low";
  }

  showScoreBreakdown(index) {
    const candidate = this.currentResults[index];
    const breakdown = candidate.breakdown;

    const modalBody = document.getElementById("scoreModalBody");
    modalBody.innerHTML = `
            <h6>${candidate.name} - Score Breakdown</h6>
            <div class="row">
                <div class="col-md-6">
                    <canvas id="scoreChart" width="200" height="200"></canvas>
                </div>
                <div class="col-md-6">
                    <div class="breakdown-details">
                        <div class="mb-2">
                            <strong>Skills Match:</strong> ${
                              breakdown.skills
                            }/60 points
                            <div class="progress">
                                <div class="progress-bar" style="width: ${
                                  (breakdown.skills / 60) * 100
                                }%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <strong>Experience:</strong> ${
                              breakdown.experience
                            }/25 points
                            <div class="progress">
                                <div class="progress-bar bg-info" style="width: ${
                                  (breakdown.experience / 25) * 100
                                }%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <strong>Education:</strong> ${
                              breakdown.education
                            }/10 points
                            <div class="progress">
                                <div class="progress-bar bg-success" style="width: ${
                                  (breakdown.education / 10) * 100
                                }%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <strong>Keywords:</strong> ${
                              breakdown.keywords
                            }/5 points
                            <div class="progress">
                                <div class="progress-bar bg-warning" style="width: ${
                                  (breakdown.keywords / 5) * 100
                                }%"></div>
                            </div>
                        </div>
                        <hr>
                        <div><strong>Total Score:</strong> ${
                          candidate.score
                        }/100</div>
                        <div class="mt-2">
                            <strong>Matched Skills:</strong><br>
                            ${candidate.matchedSkills || "None"}
                        </div>
                    </div>
                </div>
            </div>
        `;

    const modalElement = document.getElementById("scoreModal");
    const modal = new bootstrap.Modal(modalElement);
    modal.show();
  }

  async exportResults(format) {
    if (!this.currentJdId) {
      alert("No screening results to export.");
      return;
    }

    try {
      if (this.isOffline) {
        this.exportOfflineResults(format);
      } else {
        const url = `/export/${format}/${this.currentJdId}`;
        const link = document.createElement("a");
        link.href = url;
        link.download = `screening_results.${format}`;
        link.click();
      }
    } catch (error) {
      console.error("Export error:", error);
      alert(`Error exporting ${format.toUpperCase()}: ${error.message}`);
    }
  }

  exportOfflineResults(format) {
    if (format === "csv") {
      const csvContent = this.generateCSV(this.currentResults);
      this.downloadFile(csvContent, "screening_results.csv", "text/csv");
    } else {
      alert(
        "Excel export is not available in offline mode. Please use CSV format."
      );
    }
  }

  generateCSV(results) {
    const headers = [
      "Name",
      "Email",
      "Resume File",
      "Score",
      "Matched Skills",
      "Experience (Years)",
      "Education",
      "Location",
    ];
    const rows = results.map((r) => [
      r.name,
      r.email || "",
      r.filename,
      r.score,
      r.matchedSkills,
      r.experienceYears || 0,
      r.education || "",
      r.location || "",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((field) => `"${field}"`).join(","))
      .join("\n");

    return csvContent;
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  switchToResultsTab() {
    const resultsTab = document.getElementById("results-tab");
    const tab = new bootstrap.Tab(resultsTab);
    tab.show();
  }

  showAlert(containerId, message, type) {
    const container = document.getElementById(containerId);
    container.innerHTML = `
            <div class="alert alert-${type}">
                <i class="fas fa-${
                  type === "success"
                    ? "check-circle"
                    : type === "danger"
                    ? "exclamation-triangle"
                    : "info-circle"
                }"></i>
                ${message}
            </div>
        `;
  }


  showProgress(show) {
    const container = document.querySelector(".progress-container");
    container.style.display = show ? "block" : "none";
    if (!show) {
      this.updateProgress(0);
    }
  }

  updateProgress(percent) {
    const progressBar = document.querySelector(".progress-bar");
    progressBar.style.width = `${percent}%`;
  }

  showQuickActions(showAnalyze, showResults) {
    const analyzeBtn = document.getElementById("quickAnalyzeBtn");
    const resultsBtn = document.getElementById("viewResultsBtn");

    if (analyzeBtn) {
      analyzeBtn.style.display = showAnalyze ? "inline-block" : "none";
    }
    if (resultsBtn) {
      resultsBtn.style.display = showResults ? "inline-block" : "none";
    }
  }

  switchToScreenTab() {
    const screenTab = document.getElementById("screen-tab");
    const tab = new bootstrap.Tab(screenTab);
    tab.show();
  }

  switchToResultsTab() {
    const resultsTab = document.getElementById("results-tab");
    const tab = new bootstrap.Tab(resultsTab);
    tab.show();
  }

  showAlert(containerId, message, type) {
    const container = document.getElementById(containerId);
    const alertHtml = `
            <div class="alert alert-${type} alert-dismissible fade show">
                <i class="fas fa-${
                  type === "success"
                    ? "check-circle"
                    : type === "danger"
                    ? "exclamation-triangle"
                    : "info-circle"
                }"></i>
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;

    if (container.innerHTML.includes("alert")) {
      container.innerHTML += alertHtml;
    } else {
      container.innerHTML = alertHtml;
    }
  }

  showLoading(selector, message) {
    if (selector.startsWith(".")) {
      const element = document.querySelector(selector);
      if (element) {
        element.style.display = "inline-block";
      }
    } else {
      const container = document.getElementById(selector);
      if (container) {
        container.innerHTML = `
                    <div class="text-center">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">Loading...</span>
                        </div>
                        <p class="mt-2">${message}</p>
                    </div>
                `;
      }
    }
  }

  hideLoading(selector) {
    if (selector.startsWith(".")) {
      const element = document.querySelector(selector);
      if (element) {
        element.style.display = "none";
      }
    }
  }

  showProgress(show) {
    const container = document.querySelector(".progress-container");
    if (container) {
      container.style.display = show ? "block" : "none";
      if (!show) {
        this.updateProgress(0);
      }
    }
  }

  updateProgress(percent) {
    const progressBar = document.querySelector(".progress-bar");
    if (progressBar) {
      progressBar.style.width = `${percent}%`;
    }
  }

  showStatus(message, type = "info") {
    const indicator = document.getElementById("statusIndicator");
    const statusText = document.getElementById("statusText");
    if (indicator && statusText) {
      statusText.textContent = message;
      indicator.style.display = "block";
      const alert = indicator.querySelector(".alert");
      alert.className = `alert alert-${type}`;
    }
    console.log(`📢 [STATUS] ${message}`);
  }

  hideStatus() {
    const indicator = document.getElementById("statusIndicator");
    if (indicator) {
      indicator.style.display = "none";
    }
  }

  // Offline data management
  loadOfflineData() {
    const data = localStorage.getItem("resumeScreeningOfflineData");
    return data
      ? JSON.parse(data)
      : {
          jobDescriptions: [],
          resumes: [],
          screeningResults: [],
        };
  }

  saveOfflineData() {
    localStorage.setItem(
      "resumeScreeningOfflineData",
      JSON.stringify(this.offlineData)
    );
  }

  async syncOfflineData() {
    // Sync offline data when coming back online
    console.log("Syncing offline data...");
    // Implementation would sync with server
    this.loadJobDescriptions();
  }
}

// Initialize the application
const app = new ResumeScreeningApp();

// Global modal focus management to prevent ARIA accessibility issues
document.addEventListener('DOMContentLoaded', function() {
  const scoreModal = document.getElementById('scoreModal');
  
  if (scoreModal) {
    // Handle modal show event
    scoreModal.addEventListener('shown.bs.modal', function () {
      // Focus on the close button when modal is shown
      const closeButton = scoreModal.querySelector('.btn-close');
      if (closeButton) {
        closeButton.focus();
      }
    });
    
    // Handle modal hide event
    scoreModal.addEventListener('hidden.bs.modal', function () {
      // Remove focus from any focused element when modal is hidden
      if (document.activeElement && scoreModal.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    });
    
    // Handle escape key to ensure proper focus management
    scoreModal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const closeButton = scoreModal.querySelector('.btn-close');
        if (closeButton) {
          closeButton.focus();
        }
      }
    });
  }
});
