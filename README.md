# Resume Screening Tool

A lightweight Progressive Web App (PWA) for intelligent resume screening and candidate matching. Built with Node.js, Express, SQLite, and vanilla JavaScript with offline support.

## Features

✅ **Job Description Processing**: Upload job descriptions (PDF/TXT) with automatic parsing of skills, experience requirements, education, and location  
✅ **Bulk Resume Upload**: Process multiple resumes simultaneously with duplicate detection  
✅ **Intelligent Scoring**: 0-100 scoring algorithm weighing skills (60%), experience (25%), education (10%), and keywords (5%)  
✅ **Smart Matching**: Synonym mapping for tech skills (e.g., .NET ↔ C#, microservices ↔ SOA)  
✅ **Advanced Filtering**: Filter by minimum score, location, and years of experience  
✅ **Export Options**: Download results as CSV or Excel files  
✅ **PWA Support**: Works offline with service worker caching and client-side processing  
✅ **Responsive UI**: Bootstrap-based interface optimized for desktop and mobile  
✅ **Duplicate Detection**: Identifies duplicate resumes by email or name+phone

## Quick Start

### Prerequisites

- Node.js 16+
- npm or yarn

### Installation

1. **Clone or create the project directory**:

```bash
mkdir resume-screening-tool
cd resume-screening-tool
```

2. **Save the server code** as `server.js`

3. **Create the public directory** and save the frontend files:

```bash
mkdir public
# Save index.html, app.js, service-worker.js, manifest.json in public/
```

4. **Install dependencies**:

```bash
npm install express multer sqlite3 pdf-parse csv-writer exceljs
```

5. **Start the server**:

```bash
npm start
```

6. **Open your browser** to `http://localhost:3001`

## Usage Guide

### 1. Upload Job Description

- Go to the "Upload & Setup" tab
- Enter a job title
- Drag & drop or select a job description file (.txt or .pdf)
- Click "Upload Job Description"
- Review the automatically parsed skills, experience requirements, and other details

### 2. Upload Resumes

- In the same tab, drag & drop or select multiple resume files
- Supported formats: .txt, .pdf
- Click "Upload Resumes"
- The system will process resumes and detect duplicates

### 3. Screen Candidates

- Go to the "Screen Resumes" tab
- Select the job description from the dropdown
- Set filters (minimum score, experience, location) if needed
- Click "Start Screening"

### 4. Review Results

- View results in the "Results" tab
- See ranking, scores, matched skills, and candidate details
- Click the chart icon to see detailed score breakdowns
- Export results as CSV or Excel

## Scoring Algorithm

The scoring system uses a weighted approach:

- **Skills Match (60%)**: Percentage of required skills found in resume
- **Experience (25%)**: Years of experience vs. requirements
- **Education (10%)**: Degree level matching
- **Keywords (5%)**: Domain-specific keyword matching

### Skill Synonyms

The system recognizes common tech skill synonyms:

- JavaScript ↔ JS, Node.js, React, Angular, Vue
- C# ↔ .NET, .NET Core, ASP.NET
- Python ↔ Django, Flask, FastAPI
- Java ↔ Spring, Hibernate
- And many more...

## Offline Support

The PWA works offline by:

- Caching UI assets via service worker
- Storing job descriptions and resumes in localStorage
- Performing client-side screening when offline
- Syncing data when connection is restored

## API Endpoints

- `POST /upload-jd` - Upload job description
- `POST /upload-resumes` - Upload multiple resumes
- `POST /screen` - Screen resumes against job description
- `GET /job-descriptions` - List all job descriptions
- `GET /export/csv/:jdId` - Export results as CSV
- `GET /export/excel/:jdId` - Export results as Excel
- `GET /health` - Health check endpoint

## Database Schema

### Job Descriptions

```sql
CREATE TABLE job_descriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT,
  content TEXT,
  required_skills TEXT,
  experience_years INTEGER,
  education TEXT,
  location TEXT,
  keywords TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Resumes

```sql
CREATE TABLE resumes (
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
);
```

### Screening Results

```sql
CREATE TABLE screening_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jd_id INTEGER,
  resume_id INTEGER,
  score INTEGER,
  matched_skills TEXT,
  score_breakdown TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (jd_id) REFERENCES job_descriptions (id),
  FOREIGN KEY (resume_id) REFERENCES resumes (id)
);
```

## Sample Test Data

Create a test folder with sample files:

### Sample Job Description (sample_jd.txt)

```
Senior Software Engineer - Remote

We are seeking a Senior Software Engineer to join our growing team.

Required Skills:
- JavaScript, React, Node.js
- Python, Django or Flask
- SQL databases (PostgreSQL preferred)
- REST API development
- Git version control

Experience: 5+ years of software development experience

Education: Bachelor's degree in Computer Science or related field

Location: Remote (US timezone preferred)

Responsibilities:
- Design and develop scalable web applications
- Collaborate with cross-functional teams
- Write clean, maintainable code
- Participate in code reviews
- Mentor junior developers
```

### Sample Resume 1 (resume1.txt)

```
John Smith
john.smith@email.com
(555) 123-4567
San Francisco, CA

EXPERIENCE
Senior Developer at TechCorp (2019-2024)
- Led development of React-based web applications
- Built RESTful APIs using Node.js and Express
- Worked with PostgreSQL databases
- Mentored 3 junior developers

Software Engineer at StartupXYZ (2017-2019)
- Developed Python applications using Django
- Implemented user authentication systems
- Collaborated using Git workflows

SKILLS
JavaScript, React, Node.js, Python, Django, PostgreSQL, Git, HTML, CSS

EDUCATION
Bachelor of Science in Computer Science
University of California, Berkeley (2017)
```

### Sample Resume 2 (resume2.txt)

```
Sarah Johnson
sarah.j@email.com
(555) 987-6543
Austin, TX

PROFESSIONAL EXPERIENCE
Full Stack Developer - InnovateTech (2020-2024)
- Built modern web applications using React and Node.js
- Designed database schemas in PostgreSQL
- Implemented CI/CD pipelines
- Created comprehensive API documentation

Junior Developer - WebSolutions (2018-2020)
- Developed web applications using JavaScript and Python
- Used Flask framework for backend development
- Worked with MySQL databases

TECHNICAL SKILLS
JavaScript, React, Vue.js, Node.js, Python, Flask, PostgreSQL, MySQL, Git, Docker

EDUCATION
Master of Computer Science
University of Texas at Austin (2018)
Bachelor of Engineering in Software Engineering
Texas A&M University (2016)
```

### Sample Resume 3 (resume3.txt)

```
Mike Chen
m.chen@email.com
(555) 456-7890
Seattle, WA

WORK EXPERIENCE
Software Developer at CloudTech (2021-2024)
- Developed microservices using Java and Spring Boot
- Worked with MongoDB and Redis
- Implemented authentication with OAuth2

Intern Developer at DataCorp (2020-2021)
- Built data visualization tools using D3.js
- Worked with Python for data processing
- Used SQLite for local data storage

SKILLS
Java, Spring Boot, Python, JavaScript, D3.js, MongoDB, Redis, SQLite, Git

EDUCATION
Bachelor of Science in Information Technology
University of Washington (2020)
```

## Installation with Sample Data

1. **Complete setup** following the Quick Start guide

2. **Create sample data folder**:

```bash
mkdir sample_data
# Add the sample files above to this folder
```

3. **Test the application**:
   - Upload `sample_jd.txt` as job description
   - Upload all three resume files
   - Run screening to see scores:
     - John Smith: ~85% (strong match)
     - Sarah Johnson: ~90% (excellent match)
     - Mike Chen: ~45% (partial match)

## Development

### Running in Development Mode

```bash
npm install -g nodemon
npm run dev
```

### Code Structure

```
resume-screening-tool/
├── server.js              # Express server
├── package.json           # Dependencies
├── screening.db           # SQLite database (auto-created)
├── uploads/              # Temporary file uploads (auto-created)
├── public/
│   ├── index.html        # Main UI
│   ├── app.js           # Frontend logic
│   ├── service-worker.js # PWA offline support
│   └── manifest.json    # PWA manifest
└── sample_data/         # Test files
    ├── sample_jd.txt
    ├── resume1.txt
    ├── resume2.txt
    └── resume3.txt
```

## Deployment

### Local Deployment

The application is ready to run locally. Just ensure Node.js 16+ is installed.

### Production Deployment

For production deployment:

1. **Environment Variables**:

```bash
export PORT=3001
export NODE_ENV=production
```

2. **Database**: The app uses SQLite by default. For high-volume usage, consider switching to PostgreSQL by modifying the database connection in `server.js`.

3. **File Storage**: For production, consider using cloud storage (AWS S3, etc.) instead of local file storage.

4. **Security**: Add authentication, rate limiting, and input validation for production use.

## Browser Support

- Chrome 60+
- Firefox 55+
- Safari 11+
- Edge 79+

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:

- Check the GitHub issues page
- Review the code comments for implementation details
- Test with the provided sample data

## Future Enhancements

Potential improvements:

- Machine learning-based scoring
- Integration with ATS systems
- Advanced analytics and reporting
- Multi-language resume support
- Automated interview scheduling
- Skills gap analysis
- Team collaboration features
