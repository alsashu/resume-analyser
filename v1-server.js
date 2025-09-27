const express = require("express");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static("public"));

// Add this debug code to your server.js file right after the app.use() middleware lines

console.log("🚀 Setting up routes...");

// Debug middleware to log all requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage: storage });

// Basic route
app.get("/", (req, res) => {
  res.json({ message: "Analyzer Backend Server is running!" });
});

// Test route to verify server is working
app.get("/test", (req, res) => {
  res.json({ message: "Server is working!", timestamp: new Date() });
});

// Health check route
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Visit http://localhost:${PORT} to see the server`);
});

// Get job descriptions (ENSURE THIS IS BEFORE OTHER ROUTES)
app.get("/job-descriptions", (req, res) => {
  console.log("📋 Job descriptions endpoint called");
  db.all(
    "SELECT id, title, created_at FROM job_descriptions ORDER BY created_at DESC",
    (err, rows) => {
      if (err) {
        console.error("❌ Database error:", err);
        return res.status(500).json({ error: "Database error" });
      }
      console.log("✅ Returning job descriptions:", rows);
      res.json(rows || []);
    }
  );
});

console.log("✅ Routes setup complete");

module.exports = app;
