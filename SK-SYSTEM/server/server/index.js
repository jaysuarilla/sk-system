const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

// Handle invalid JSON in requests
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('Invalid JSON received:', err.message);
    return res.status(400).json({ success: false, message: 'Invalid JSON payload' });
  }
  next(err);
});

// Connect to MySQL
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "jay1022", // <-- change this
  database: "sk_system",
});

db.connect((err) => {
  if (err) {
    console.error("DB connection failed:", err);
  } else {
    console.log("Connected to MySQL");

    // Create users table if it doesn't exist
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        age INT NOT NULL,
        birthdate DATE NOT NULL,
        contact_number VARCHAR(50) NOT NULL,
        backup_contact_number VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Create uploads table
    const createUploadsTableSQL = `
      CREATE TABLE IF NOT EXISTS uploads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        type VARCHAR(100) NOT NULL,
        filename VARCHAR(255) NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `;

    db.query(createTableSQL, (err) => {
      if (err) {
        console.error("Error creating users table:", err);
      } else {
        console.log("Users table ready");
        // Create uploads table after users
        db.query(createUploadsTableSQL, (err) => {
          if (err) {
            console.error("Error creating uploads table:", err);
          } else {
            console.log("Uploads table ready");
          }
        });
      }
    });
  }
});

// REGISTER
app.post("/register", (req, res) => {
  const {
    username,
    password,
    role,
    email,
    age,
    birthdate,
    contactNumber,
    backupContactNumber,
  } = req.body;

  console.log("REGISTER REQUEST RECEIVED:", {
    username,
    password,
    role,
    email,
    age,
    birthdate,
    contactNumber,
    backupContactNumber,
  });

  if (
    !username ||
    !password ||
    !role ||
    !email ||
    !age ||
    !birthdate ||
    !contactNumber ||
    !backupContactNumber
  ) {
    console.log("Missing fields!");
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  const sql = `INSERT INTO users (
    username,
    password,
    role,
    email,
    age,
    birthdate,
    contact_number,
    backup_contact_number
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

  db.query(
    sql,
    [
      username,
      password,
      role,
      email,
      age,
      birthdate,
      contactNumber,
      backupContactNumber,
    ],
    (err, result) => {
      if (err) {
        console.error("DB ERROR:", err);
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ success: false, message: "Username or email already exists" });
        }
        return res.status(500).json({ success: false, message: "Database error: " + err.message });
      }

      console.log("USER INSERTED SUCCESSFULLY:", username);
      res.json({ success: true, message: "Registered successfully" });
    }
  );
});
// LOGIN
app.post("/login", (req, res) => {
  const { username, password, role } = req.body;

  const sql = "SELECT * FROM users WHERE username=? AND password=? AND role=?";
  db.query(sql, [username, password, role], (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    if (result.length > 0) {
      res.json({ success: true, user: result[0] });
    } else {
      res.json({ success: false, message: "Invalid credentials" });
    }
  });
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});