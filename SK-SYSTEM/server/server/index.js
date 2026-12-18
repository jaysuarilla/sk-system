const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env"), override: true });
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");
const {
  sendWelcomeEmail,
  sendApprovalStatusEmail,
  sendAnnouncementNotification
} = require("./emailService");

const app = express();

app.use(cors());
app.use(express.json());

// Allow both /api/* and direct /* requests so Express can also serve the built frontend directly
app.use((req, res, next) => {
  if (req.url === "/api" || req.url.startsWith("/api/")) {
    req.isApiRequest = true;
    req.url = req.url.slice(4) || "/";
  }
  next();
});
// Configure upload directories
const primaryUploadsDir = path.resolve(__dirname, '../../uploads');
const serverUploadsDir = path.join(__dirname, 'uploads');
const cwdUploadsDir = path.resolve(process.cwd(), 'uploads');

[primaryUploadsDir, serverUploadsDir, cwdUploadsDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Serve uploads: check MySQL (persistent on cloud hosts like Render) first, then fallback to local disk
app.get('/uploads/:filename', (req, res, next) => {
  const { filename } = req.params;
  if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return res.status(400).send("Invalid filename");
  }
  const sql = "SELECT file_data, mime_type, original_name FROM uploads WHERE filename = ? LIMIT 1";
  db.query(sql, [filename], (err, rows) => {
    if (!err && rows && rows.length > 0 && rows[0].file_data) {
      const row = rows[0];
      res.setHeader("Content-Type", row.mime_type || "application/octet-stream");
      const safeName = String(row.original_name || filename).replace(/["\r\n]/g, "");
      res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(row.file_data);
    }
    return next();
  });
});

// Serve legacy local uploads static routes as fallback
app.use('/uploads', express.static(primaryUploadsDir));
app.use('/uploads', express.static(serverUploadsDir));
app.use('/uploads', express.static(cwdUploadsDir));

// Configure multer memory storage so uploaded files are saved directly into MySQL (survives Render restarts)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// PASSWORD HASHING (Node built-in scrypt) & SIGNED SESSION TOKENS (HS256 JWT)
const SCRYPT_PREFIX = "scrypt$";
let authSecret = process.env.AUTH_SECRET || crypto.randomBytes(32).toString("hex");

function isHashedPassword(stored) {
  return typeof stored === "string" && stored.startsWith(SCRYPT_PREFIX) && stored.split("$").length === 3;
}

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

function verifyPassword(plainPassword, storedPassword) {
  if (!storedPassword || typeof plainPassword !== "string") return false;
  if (isHashedPassword(storedPassword)) {
    const [, salt, storedHex] = storedPassword.split("$");
    try {
      const derivedBuf = crypto.scryptSync(plainPassword, salt, 64);
      const storedBuf = Buffer.from(storedHex, "hex");
      if (derivedBuf.length !== storedBuf.length) return false;
      return crypto.timingSafeEqual(derivedBuf, storedBuf);
    } catch {
      return false;
    }
  }
  // Legacy plaintext fallback (upgraded to scrypt automatically)
  const a = Buffer.from(plainPassword);
  const b = Buffer.from(String(storedPassword));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeUser(userRow) {
  if (!userRow) return null;
  const { password, ...safeUser } = userRow;
  return safeUser;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function signToken(payload, expiresInSeconds = 7 * 24 * 3600) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: nowSec,
      exp: nowSec + expiresInSeconds,
    })
  );
  const signature = crypto
    .createHmac("sha256", authSecret)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", authSecret)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(body));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  const payload = verifyToken(token);
  if (!payload || payload.purpose === "initial_password_change") {
    return res.status(401).json({ success: false, message: "Authentication required. Please log in again." });
  }
  req.auth = payload;
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    requireAuth(req, res, () => {
      if (!allowedRoles.includes(req.auth.role)) {
        return res.status(403).json({ success: false, message: "Access denied for your role." });
      }
      next();
    });
  };
}

function requireAdminOrApprovedMemberEdit(req, res, next) {
  requireRole("admin", "member")(req, res, () => {
    if (req.auth.role === "admin") {
      return next();
    }
    const sql = "SELECT status FROM edit_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1";
    db.query(sql, [req.auth.id], (err, results) => {
      if (err) {
        console.error("DB ERROR verifying member edit permission:", err);
        return res.status(500).json({ success: false, message: "Database error" });
      }
      if (!results || results.length === 0 || results[0].status !== "approved") {
        return res.status(403).json({
          success: false,
          message: "Edit permission required. Please request approval from an Admin.",
        });
      }
      next();
    });
  });
}

function saveSystemSetting(key, value) {
  const sql = `
    INSERT INTO system_settings (setting_key, setting_value)
    VALUES (?, ?)
    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
  `;
  db.query(sql, [key, String(value)], (err) => {
    if (err) {
      console.error(`DB ERROR saving setting ${key}:`, err);
    }
  });
}

function migrateLegacyPasswords() {
  db.query("SELECT id, password FROM users", (err, rows) => {
    if (err || !rows) return;
    let migrated = 0;
    rows.forEach((row) => {
      if (row.password && !isHashedPassword(row.password)) {
        const hashed = hashPassword(row.password);
        db.query("UPDATE users SET password = ? WHERE id = ?", [hashed, row.id], (upErr) => {
          if (upErr) {
            console.error(`Error hashing legacy password for user ${row.id}:`, upErr);
          }
        });
        migrated++;
      }
    });
    if (migrated > 0) {
      console.log(`Migrated ${migrated} legacy plaintext password(s) to scrypt hashes.`);
    }
  });
}

// PERSISTENT OPEN HOURS & RENEWAL HOURS STATE
let openHoursEndTime = 0;
let renewalHoursEndTime = 0;

function loadSystemSettings() {
  const createSettingsTableSQL = `
    CREATE TABLE IF NOT EXISTS system_settings (
      setting_key VARCHAR(100) PRIMARY KEY,
      setting_value VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `;
  db.query(createSettingsTableSQL, (err) => {
    if (err) {
      console.error("Error creating system_settings table:", err);
      return;
    }

    db.query("SELECT setting_key, setting_value FROM system_settings", (selErr, rows) => {
      if (selErr) {
        console.error("Error loading system_settings:", selErr);
        return;
      }

      const map = {};
      (rows || []).forEach((r) => {
        map[r.setting_key] = r.setting_value;
      });

      if (map.open_hours_end_time) {
        const parsedOpen = Number(map.open_hours_end_time);
        if (!Number.isNaN(parsedOpen)) openHoursEndTime = parsedOpen;
      }
      if (map.renewal_hours_end_time) {
        const parsedRenewal = Number(map.renewal_hours_end_time);
        if (!Number.isNaN(parsedRenewal)) renewalHoursEndTime = parsedRenewal;
      }

      if (!process.env.AUTH_SECRET) {
        if (map.auth_secret) {
          authSecret = map.auth_secret;
        } else {
          saveSystemSetting("auth_secret", authSecret);
        }
      }

      console.log("System settings loaded (persistent timers & auth secret ready)");
    });
  });
}

// Handle invalid JSON in requests
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('Invalid JSON received:', err.message);
    return res.status(400).json({ success: false, message: 'Invalid JSON payload' });
  }
  next(err);
});

// Connect to MySQL (supports local MySQL as well as cloud providers like Railway, Aiven, TiDB, Render)
function resolveDbConfig() {
  const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  if (connectionUrl) {
    try {
      const parsed = new URL(connectionUrl);
      const sslParam = parsed.searchParams.get("ssl-mode") || parsed.searchParams.get("ssl");
      const needsSsl =
        process.env.DB_SSL === "true" ||
        parsed.hostname.includes("tidbcloud.com") ||
        (sslParam && sslParam.toLowerCase() !== "disabled" && sslParam.toLowerCase() !== "false");
      return {
        host: parsed.hostname,
        port: Number(parsed.port || 3306),
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
        database: parsed.pathname.replace(/^\//, "") || "sk_system",
        ssl: needsSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
      };
    } catch (e) {
      console.error("Invalid MYSQL_URL / DATABASE_URL format, falling back to individual DB_* env vars:", e.message);
    }
  }

  const host = process.env.DB_HOST || process.env.MYSQLHOST || "localhost";
  const needsSsl = process.env.DB_SSL === "true" || host.includes("tidbcloud.com");
  return {
    host,
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
    user: process.env.DB_USER || process.env.MYSQLUSER || "root",
    password:
      process.env.DB_PASSWORD !== undefined
        ? process.env.DB_PASSWORD
        : process.env.MYSQLPASSWORD !== undefined
        ? process.env.MYSQLPASSWORD
        : "Ynew_123",
    database: process.env.DB_NAME || process.env.MYSQLDATABASE || "sk_system",
    ssl: needsSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
  };
}

const dbConfig = resolveDbConfig();

const db = mysql.createPool({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  database: dbConfig.database,
  ssl: dbConfig.ssl,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

function initializeDatabaseSchema() {
  console.log(`Connected to MySQL (${dbConfig.host}:${dbConfig.port}/${dbConfig.database})`);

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
          approved BOOLEAN NOT NULL DEFAULT FALSE,
          profile_image VARCHAR(255) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      const alterApprovedColumnSQL = `
        ALTER TABLE users
        ADD COLUMN approved BOOLEAN NOT NULL DEFAULT FALSE
      `;

      const alterProfileImageColumnSQL = `
        ALTER TABLE users
        ADD COLUMN profile_image VARCHAR(255) DEFAULT NULL
      `;

      const alterReviewedColumnSQL = `
        ALTER TABLE users
        ADD COLUMN reviewed BOOLEAN NOT NULL DEFAULT FALSE
      `;

      const alterApprovedAtColumnSQL = `
        ALTER TABLE users
        ADD COLUMN approved_at TIMESTAMP DEFAULT NULL
      `;

      const alterRejectedAtColumnSQL = `
        ALTER TABLE users
        ADD COLUMN rejected_at TIMESTAMP DEFAULT NULL
      `;

      const alterGenderColumnSQL = `
        ALTER TABLE users
        ADD COLUMN gender VARCHAR(50) DEFAULT NULL
      `;

      const alterSchoolColumnSQL = `
        ALTER TABLE users
        ADD COLUMN school VARCHAR(255) DEFAULT NULL
      `;

      const alterFullNameColumnSQL = `
        ALTER TABLE users
        ADD COLUMN fullname VARCHAR(255) DEFAULT NULL
      `;

      const alterGradeLevelColumnSQL = `
        ALTER TABLE users
        ADD COLUMN grade_level VARCHAR(255) DEFAULT NULL
      `;

      const alterAddressColumnSQL = `
        ALTER TABLE users
        ADD COLUMN address VARCHAR(255) DEFAULT NULL
      `;

      const alterMustChangePasswordColumnSQL = `
        ALTER TABLE users
        ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE
      `;

      // Create uploads table (includes LONGBLOB file_data for persistent cloud hosting on Render)
      const createUploadsTableSQL = `
        CREATE TABLE IF NOT EXISTS uploads (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          type VARCHAR(100) NOT NULL,
          filename VARCHAR(255) NOT NULL,
          original_name VARCHAR(255) NOT NULL,
          mime_type VARCHAR(150) DEFAULT NULL,
          file_data LONGBLOB DEFAULT NULL,
          uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `;

      db.query(createTableSQL, (err) => {
        if (err) {
          console.error("Error creating users table:", err);
        } else {
          db.query(alterApprovedColumnSQL, (alterErr) => {
            if (alterErr && alterErr.code !== "ER_DUP_FIELDNAME") {
              console.error("Error updating approved column:", alterErr);
            }

            db.query(alterProfileImageColumnSQL, (profileErr) => {
              if (profileErr && profileErr.code !== "ER_DUP_FIELDNAME") {
                console.error("Error updating profile image column:", profileErr);
              }

              db.query(alterReviewedColumnSQL, (reviewErr) => {
                if (reviewErr && reviewErr.code !== "ER_DUP_FIELDNAME") {
                  console.error("Error updating reviewed column:", reviewErr);
                }

                db.query(alterApprovedAtColumnSQL, (approvedAtErr) => {
                  if (approvedAtErr && approvedAtErr.code !== "ER_DUP_FIELDNAME") {
                    console.error("Error updating approved_at column:", approvedAtErr);
                  }

                  db.query(alterRejectedAtColumnSQL, (rejectedAtErr) => {
                    if (rejectedAtErr && rejectedAtErr.code !== "ER_DUP_FIELDNAME") {
                      console.error("Error updating rejected_at column:", rejectedAtErr);
                    }

                    db.query(alterGenderColumnSQL, (genderErr) => {
                      if (genderErr && genderErr.code !== "ER_DUP_FIELDNAME") {
                        console.error("Error updating gender column:", genderErr);
                      }

                       db.query(alterSchoolColumnSQL, (schoolErr) => {
                        if (schoolErr && schoolErr.code !== "ER_DUP_FIELDNAME") {
                          console.error("Error updating school column:", schoolErr);
                        }

                        db.query(alterFullNameColumnSQL, (fullnameErr) => {
                          if (fullnameErr && fullnameErr.code !== "ER_DUP_FIELDNAME") {
                            console.error("Error updating fullname column:", fullnameErr);
                          }

                          db.query(alterGradeLevelColumnSQL, (gradeLevelErr) => {
                            if (gradeLevelErr && gradeLevelErr.code !== "ER_DUP_FIELDNAME") {
                              console.error("Error updating grade_level column:", gradeLevelErr);
                            }

                            db.query(alterAddressColumnSQL, (addressErr) => {
                              if (addressErr && addressErr.code !== "ER_DUP_FIELDNAME") {
                                console.error("Error updating address column:", addressErr);
                              }

                              db.query(alterMustChangePasswordColumnSQL, (mustChangeErr) => {
                                if (mustChangeErr && mustChangeErr.code !== "ER_DUP_FIELDNAME") {
                                  console.error("Error updating must_change_password column:", mustChangeErr);
                                } else {
                                  console.log("Users table ready");
                                }
                                initDependentTables();
                              });
                            });
                          });
                        });
                      });
                    });
                  });
                });
              });

              function initDependentTables() {
                // Create uploads table after users migrations finish
                db.query(createUploadsTableSQL, (err) => {
                  if (err) {
                    console.error("Error creating uploads table:", err);
                  } else {
                    db.query("ALTER TABLE uploads ADD COLUMN mime_type VARCHAR(150) DEFAULT NULL", (mErr) => {
                      if (mErr && mErr.code !== "ER_DUP_FIELDNAME") {
                        console.error("Error adding uploads.mime_type:", mErr);
                      }
                      db.query("ALTER TABLE uploads ADD COLUMN file_data LONGBLOB DEFAULT NULL", (fErr) => {
                        if (fErr && fErr.code !== "ER_DUP_FIELDNAME") {
                          console.error("Error adding uploads.file_data:", fErr);
                        }
                        console.log("Uploads table ready");

                        // Create edit_requests table
                  const createEditRequestsTableSQL = `
                    CREATE TABLE IF NOT EXISTS edit_requests (
                      id INT AUTO_INCREMENT PRIMARY KEY,
                      user_id INT NOT NULL,
                      username VARCHAR(255) NOT NULL,
                      status VARCHAR(50) DEFAULT 'pending',
                      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                    )
                  `;
                  db.query(createEditRequestsTableSQL, (err) => {
                    if (err) {
                      console.error("Error creating edit_requests table:", err);
                    } else {
                      console.log("Edit_requests table ready");
                      
                      const createSkLogsTableSQL = `
                        CREATE TABLE IF NOT EXISTS sk_logs (
                          id INT AUTO_INCREMENT PRIMARY KEY,
                          user_id INT NOT NULL,
                          username VARCHAR(255) NOT NULL,
                          role VARCHAR(50) DEFAULT NULL,
                          time_in TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                          time_out TIMESTAMP NULL DEFAULT NULL,
                          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                        )
                      `;
                      const alterSkLogsRoleColumnSQL = `
                        ALTER TABLE sk_logs
                        ADD COLUMN role VARCHAR(50) DEFAULT NULL
                      `;
                      db.query(createSkLogsTableSQL, (err) => {
                        if (err) {
                          console.error("Error creating sk_logs table:", err);
                        } else {
                          db.query(alterSkLogsRoleColumnSQL, (roleErr) => {
                            if (roleErr && roleErr.code !== "ER_DUP_FIELDNAME") {
                              console.error("Error updating sk_logs role column:", roleErr);
                            } else {
                              // Backfill role on existing sk_logs rows from users table
                              const backfillRoleSql = `
                                UPDATE sk_logs l
                                LEFT JOIN users u_id ON l.user_id = u_id.id
                                LEFT JOIN users u_name ON l.username = u_name.username
                                SET l.role = COALESCE(u_id.role, u_name.role)
                                WHERE (l.role IS NULL OR l.role = '')
                                  AND COALESCE(u_id.role, u_name.role) IS NOT NULL
                              `;
                              db.query(backfillRoleSql, (bfErr) => {
                                if (bfErr) {
                                  console.error("Error backfilling sk_logs role:", bfErr);
                                }
                                console.log("Sk_logs table ready");
                              });
                            }
                          });

                          // Create announcements table
                          const createAnnouncementsTableSQL = `
                            CREATE TABLE IF NOT EXISTS announcements (
                              id INT AUTO_INCREMENT PRIMARY KEY,
                              title VARCHAR(255) NOT NULL,
                              message TEXT NOT NULL,
                              target_audience VARCHAR(50) NOT NULL,
                              sending_method VARCHAR(50) NOT NULL,
                              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                            )
                          `;
                          db.query(createAnnouncementsTableSQL, (annErr) => {
                            if (annErr) {
                              console.error("Error creating announcements table:", annErr);
                            } else {
                              console.log("Announcements table ready");
                            }
                          });

                          // Create activity_logs table
                          const createActivityLogsTableSQL = `
                            CREATE TABLE IF NOT EXISTS activity_logs (
                              id INT AUTO_INCREMENT PRIMARY KEY,
                              resident_id INT NULL,
                              resident_name VARCHAR(255) NOT NULL,
                              action VARCHAR(50) NOT NULL,
                              performed_by VARCHAR(255) DEFAULT NULL,
                              performed_by_role VARCHAR(50) DEFAULT NULL,
                              details VARCHAR(255) DEFAULT NULL,
                              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                              FOREIGN KEY (resident_id) REFERENCES users(id) ON DELETE SET NULL
                            )
                          `;
                          db.query(createActivityLogsTableSQL, (actErr) => {
                            if (actErr) {
                              console.error("Error creating activity_logs table:", actErr);
                            } else {
                              console.log("Activity_logs table ready");
                            }
                          });

                          loadSystemSettings();
                          migrateLegacyPasswords();
                          seedDefaultAdminIfNeeded();
                        }
                      });
                    }
                  });
                      });
                    });
                  }
                });
              }
            });
          });
        }
      });
}

function seedDefaultAdminIfNeeded() {
  db.query("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'", (err, rows) => {
    if (err || !rows) return;
    if (Number(rows[0].count || 0) > 0) return;

    const adminUsername = process.env.ADMIN_USERNAME || "Jay";
    const explicitPassword = process.env.ADMIN_PASSWORD;
    const initialPassword = explicitPassword || "admin123";
    const adminEmail = process.env.ADMIN_EMAIL || `${adminUsername.toLowerCase()}@sksystem.local`;
    const mustChange = explicitPassword ? 0 : 1;

    const sql = `
      INSERT INTO users (
        username, password, role, email, fullname, age, birthdate,
        contact_number, backup_contact_number, approved, must_change_password
      ) VALUES (?, ?, 'admin', ?, 'SK Administrator', 21, '2000-01-01', 'N/A', 'N/A', 1, ?)
    `;
    db.query(sql, [adminUsername, hashPassword(initialPassword), adminEmail, mustChange], (insErr) => {
      if (insErr) {
        console.error("Error seeding default admin account:", insErr);
      } else {
        console.log(`Seeded initial Admin account: username="${adminUsername}" (must_change_password=${mustChange})`);
      }
    });
  });
}

// HEALTH CHECK (used by Render)
app.get("/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});

// Ensure database exists (mainly for local MySQL; managed cloud databases already exist)
const bootstrapConn = mysql.createConnection({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  ssl: dbConfig.ssl,
});

bootstrapConn.connect((bootErr) => {
  if (bootErr) {
    console.error("DB connection failed:", bootErr);
    return;
  }
  bootstrapConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``, (createErr) => {
    if (createErr && createErr.code !== "ER_DBACCESS_DENIED_ERROR") {
      console.error("Note while creating database:", createErr.message);
    }
    bootstrapConn.end();
    initializeDatabaseSchema();
  });
});

// PERSISTENT OPEN HOURS & RENEWAL HOURS ENDPOINTS
app.post("/open-hours", requireRole("admin"), (req, res) => {
  const { hours } = req.body;
  if (hours && Number(hours) > 0) {
    openHoursEndTime = Date.now() + Number(hours) * 3600 * 1000;
  } else {
    openHoursEndTime = 0;
  }
  saveSystemSetting("open_hours_end_time", openHoursEndTime);
  const remaining = Math.max(0, Math.floor((openHoursEndTime - Date.now()) / 1000));
  res.json({ success: true, isOpen: remaining > 0, remainingSeconds: remaining, endTime: openHoursEndTime });
});

app.get("/open-hours", (req, res) => {
  const remaining = Math.max(0, Math.floor((openHoursEndTime - Date.now()) / 1000));
  res.json({ success: true, isOpen: remaining > 0, remainingSeconds: remaining, endTime: openHoursEndTime });
});

app.post("/renewal-hours", requireRole("admin"), (req, res) => {
  const { hours } = req.body;
  if (hours && Number(hours) > 0) {
    renewalHoursEndTime = Date.now() + Number(hours) * 3600 * 1000;
  } else {
    renewalHoursEndTime = 0;
  }
  saveSystemSetting("renewal_hours_end_time", renewalHoursEndTime);
  const remaining = Math.max(0, Math.floor((renewalHoursEndTime - Date.now()) / 1000));
  res.json({ success: true, isOpen: remaining > 0, remainingSeconds: remaining, endTime: renewalHoursEndTime });
});

app.get("/renewal-hours", (req, res) => {
  const remaining = Math.max(0, Math.floor((renewalHoursEndTime - Date.now()) / 1000));
  res.json({ success: true, isOpen: remaining > 0, remainingSeconds: remaining, endTime: renewalHoursEndTime });
});

// REGISTER
app.post("/register", (req, res) => {
  const now = Date.now();
  const isOpen = openHoursEndTime > now;
  if (!isOpen) {
    return res.status(403).json({ success: false, message: "Registration is closed. Office is currently closed." });
  }
  const {
    username,
    password,
    role,
    email,
    address,
    age,
    birthdate,
    contactNumber,
    backupContactNumber,
    gender,
    school,
    gradeLevel,
    fullname,
  } = req.body;
  const approved = false;

  console.log("REGISTER REQUEST RECEIVED:", {
    username,
    role,
    email,
    address,
    age,
    birthdate,
    contactNumber,
    backupContactNumber,
    gender,
    school,
    gradeLevel,
    fullname,
  });

  if (
    !username ||
    !password ||
    !role ||
    !email ||
    !address ||
    !age ||
    !birthdate ||
    !contactNumber ||
    !backupContactNumber ||
    (role === "resident" && (!gender || !school || !gradeLevel || !fullname))
  ) {
    console.log("Missing fields!");
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  if (role !== "resident") {
    return res.status(400).json({ success: false, message: "Only resident registration is allowed" });
  }
  if (role === "resident") {
    const parts = birthdate.split("-");
    if (parts.length === 3) {
      const birthYear = parseInt(parts[0], 10);
      const birthMonth = parseInt(parts[1], 10) - 1;
      const birthDay = parseInt(parts[2], 10);
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthYear;
      const m = today.getMonth() - birthMonth;
      if (m < 0 || (m === 0 && today.getDate() < birthDay)) {
        calculatedAge--;
      }
      const finalAge = calculatedAge >= 0 ? calculatedAge : 0;
      if (finalAge < 12) {
        return res.status(400).json({ success: false, message: "Applicant is underage" });
      }
      if (finalAge > 18) {
        return res.status(400).json({ success: false, message: "Applicant is overage" });
      }
    } else {
      return res.status(400).json({ success: false, message: "Invalid birthdate format" });
    }
  }

  const sql = `INSERT INTO users (
    username,
    password,
    role,
    email,
    address,
    age,
    birthdate,
    contact_number,
    backup_contact_number,
    approved,
    gender,
    school,
    grade_level,
    fullname
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  const hashedPassword = hashPassword(password);

  db.query(
    sql,
    [
      username,
      hashedPassword,
      role,
      email,
      address || null,
      age,
      birthdate,
      contactNumber,
      backupContactNumber,
      approved,
      gender || null,
      school || null,
      gradeLevel || null,
      fullname || null,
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
      if (email) {
        sendWelcomeEmail(email, username).catch((emailErr) => {
          console.error("Failed to send welcome email:", emailErr);
        });
      }
      res.json({ success: true, message: "Registered successfully" });
    }
  );
});
// LOGIN
app.post("/login", (req, res) => {
  const { username, password, role } = req.body;

  const now = Date.now();
  const isOpen = openHoursEndTime > now;

  if (role === "resident" && !isOpen) {
    return res.status(403).json({
      success: false,
      message: "Office is currently closed. Only Admin and Members can log in at this time."
    });
  }

  if (!username || !password || !role) {
    return res.status(400).json({ success: false, message: "Username, password, and role are required." });
  }

  const sql = "SELECT * FROM users WHERE username=? AND role=?";
  db.query(sql, [username, role], (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    if (result.length > 0) {
      const user = result[0];
      if (!verifyPassword(password, user.password)) {
        return res.json({ success: false, message: "Invalid credentials" });
      }

      // Upgrade legacy plaintext password to scrypt hash transparently
      if (!isHashedPassword(user.password)) {
        const upgradedHash = hashPassword(password);
        db.query("UPDATE users SET password = ? WHERE id = ?", [upgradedHash, user.id], () => {});
      }

      if (user.must_change_password) {
        const changePasswordToken = signToken(
          { id: user.id, username: user.username, role: user.role, purpose: "initial_password_change" },
          15 * 60
        );
        return res.json({
          success: false,
          mustChangePassword: true,
          userId: user.id,
          username: user.username,
          changePasswordToken,
          message: "First-time login detected. Please create a new password before logging in."
        });
      }

      const safeUser = sanitizeUser(user);
      const token = signToken({
        id: user.id,
        username: user.username,
        fullname: user.fullname || user.username,
        role: user.role,
      });

      const recordLogin = () => {
        const logSql = "INSERT INTO sk_logs (user_id, username, role, time_in) VALUES (?, ?, ?, CURRENT_TIMESTAMP)";
        db.query(logSql, [user.id, user.username, user.role], (logErr, logResult) => {
          if (logErr) {
            console.error("DB ERROR creating sk log entry:", logErr);
            return res.json({ success: true, user: safeUser, token, logId: null });
          }
          res.json({ success: true, user: safeUser, token, logId: logResult.insertId });
        });
      };

      if (user.role === "member") {
        const resetRequestsSql = "UPDATE edit_requests SET status = 'none' WHERE user_id = ?";
        db.query(resetRequestsSql, [user.id], (resetErr) => {
          if (resetErr) {
            console.error("DB ERROR resetting member edit request status on login:", resetErr);
          }
          recordLogin();
        });
      } else {
        recordLogin();
      }
    } else {
      res.json({ success: false, message: "Invalid credentials" });
    }
  });
});

// CHANGE INITIAL PASSWORD (FOR FIRST-TIME LOGIN)
app.post("/change-initial-password", (req, res) => {
  const { userId, newPassword, changePasswordToken } = req.body;

  if (!newPassword || (!changePasswordToken && !userId)) {
    return res.status(400).json({ success: false, message: "Valid verification token and new password are required." });
  }

  const verified = verifyToken(changePasswordToken);
  if (!verified || verified.purpose !== "initial_password_change") {
    return res.status(401).json({ success: false, message: "Session expired. Please log in again to change your password." });
  }

  const targetUserId = verified.id;
  const hashed = hashPassword(newPassword);
  const sql = "UPDATE users SET password = ?, must_change_password = 0 WHERE id = ? AND must_change_password = 1";
  db.query(sql, [hashed, targetUserId], (err, result) => {
    if (err) {
      console.error("DB ERROR updating initial password:", err);
      return res.status(500).json({ success: false, message: "Database error: " + err.message });
    }
    res.json({ success: true, message: "Password updated successfully! You can now log in with your new password." });
  });
});

// UPDATE OWN ACCOUNT SETTINGS (PASSWORD / CONTACT NUMBER)
app.put("/account", requireAuth, (req, res) => {
  const { password, contactNumber } = req.body;
  const updates = [];
  const params = [];

  if (password && String(password).trim() !== "") {
    updates.push("password = ?");
    params.push(hashPassword(password));
  }
  if (contactNumber !== undefined && String(contactNumber).trim() !== "") {
    updates.push("contact_number = ?");
    params.push(String(contactNumber).trim());
  }

  if (updates.length === 0) {
    return res.json({ success: true, message: "No changes to update." });
  }

  params.push(req.auth.id);
  const sql = `UPDATE users SET ${updates.join(", ")} WHERE id = ?`;
  db.query(sql, params, (err) => {
    if (err) {
      console.error("DB ERROR updating account settings:", err);
      return res.status(500).json({ success: false, message: "Database error: " + err.message });
    }
    res.json({ success: true, message: "Account updated successfully." });
  });
});

// FETCH SINGLE USER LIVE PROFILE & STATUS
app.get("/users/:id", requireAuth, (req, res) => {
  const { id } = req.params;
  if (req.auth.role === "resident" && Number(id) !== Number(req.auth.id)) {
    return res.status(403).json({ success: false, message: "Access denied." });
  }
  const sql = `
    SELECT
      id,
      username,
      role,
      email,
      age,
      birthdate,
      contact_number,
      backup_contact_number,
      approved,
      approved_at,
      rejected_at,
      reviewed,
      gender,
      school,
      grade_level,
      fullname,
      address,
      profile_image
    FROM users
    WHERE id = ?
  `;
  db.query(sql, [id], (err, results) => {
    if (err) {
      console.error("DB ERROR fetching user:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    if (!results || results.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({ success: true, user: results[0] });
  });
});

app.get("/resident-stats", requireRole("admin", "member"), (req, res) => {
  const sql = `
    SELECT
      COALESCE(SUM(approved = 0), 0) AS registered,
      COALESCE(SUM(approved = 1), 0) AS approved,
      COALESCE(SUM(approved = 2), 0) AS rejected,
      COALESCE(SUM(approved = 3), 0) AS hold,
      COALESCE(SUM(reviewed = 1), 0) AS reviewed
    FROM users
    WHERE role = 'resident'
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    const stats = result[0] || { registered: 0, approved: 0, rejected: 0, hold: 0, reviewed: 0 };
    res.json({
      success: true,
      registered: stats.registered || 0,
      approved: stats.approved || 0,
      rejected: stats.rejected || 0,
      hold: stats.hold || 0,
      reviewed: stats.reviewed || 0,
    });
  });
});

app.post("/resident/review", requireRole("admin", "member"), (req, res) => {
  const { residentId } = req.body;
  const sql = "UPDATE users SET reviewed = TRUE WHERE id = ? AND role = 'resident'";
  db.query(sql, [residentId], (err, result) => {
    if (err) {
      console.error("DB ERROR updating reviewed status:", err);
      return res.status(500).json({ success: false });
    }
    res.json({ success: true });
  });
});

app.post("/resident/reset-reviewed", requireRole("admin"), (req, res) => {
  const sql = "UPDATE users SET reviewed = FALSE WHERE role = 'resident'";
  db.query(sql, (err, result) => {
    if (err) {
      console.error("DB ERROR resetting reviewed status:", err);
      return res.status(500).json({ success: false });
    }
    res.json({ success: true });
  });
});

app.get("/resident-list", requireRole("admin", "member"), (req, res) => {
  const sql = `
    SELECT
      u.id,
      u.username,
      u.email,
      u.age,
      u.birthdate,
      u.contact_number,
      u.approved,
      u.approved_at,
      u.rejected_at,
      u.gender,
      u.school,
      u.fullname,
      COALESCE((SELECT COUNT(*) FROM uploads up WHERE up.user_id = u.id AND (up.type = 'grades' OR up.type = 'studentId')), 0) AS renewal_uploads_count
    FROM users u
    WHERE u.role = 'resident'
    ORDER BY u.created_at DESC
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    res.json({ success: true, residents: result || [] });
  });
});

// UPDATE RESIDENT STATUS
app.put("/resident-status/:id", requireAdminOrApprovedMemberEdit, (req, res) => {
  const { id } = req.params;
  const { approved, sourcePage } = req.body;
  const performedBy = req.auth.fullname || req.auth.username || "Staff";
  const performedByRole = req.auth.role;

  if (approved === undefined) {
    return res.status(400).json({ success: false, message: "Missing approved status" });
  }

  let sql = "UPDATE users SET approved = ? WHERE id = ? AND role = 'resident'";
  if (approved === 1) {
    sql = "UPDATE users SET approved = ?, approved_at = CURRENT_TIMESTAMP WHERE id = ? AND role = 'resident'";
  } else if (approved === 2) {
    sql = "UPDATE users SET approved = ?, rejected_at = CURRENT_TIMESTAMP WHERE id = ? AND role = 'resident'";
  } else {
    sql = "UPDATE users SET approved = ?, approved_at = NULL, rejected_at = NULL WHERE id = ? AND role = 'resident'";
  }

  db.query(sql, [approved, id], (err, result) => {
    if (err) {
      console.error("DB ERROR updating status:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    db.query("SELECT email, username, fullname FROM users WHERE id = ?", [id], (userErr, userRows) => {
      if (!userErr && userRows && userRows.length > 0) {
        const residentUser = userRows[0];

        // Trigger email notification for approved (1) or rejected (2) status
        if (approved === 1 || approved === 2) {
          sendApprovalStatusEmail(residentUser.email, residentUser.username, approved).catch((emailErr) => {
            console.error("Failed to send approval status email:", emailErr);
          });
        }

        // Record activity log for Accepted, Rejected, On Hold, Renewed, or Pending
        let action = "pending";
        let details = "Status reset to pending";
        const isRenewalPage = sourcePage === "renewal";

        if (approved === 1) {
          action = isRenewalPage ? "renewed" : "accepted";
          details = isRenewalPage ? "Renewal accepted" : "Application accepted";
        } else if (approved === 2) {
          action = "rejected";
          details = isRenewalPage ? "Renewal rejected" : "Application rejected";
        } else if (approved === 3) {
          action = "on_hold";
          details = isRenewalPage ? "Renewal placed on hold" : "Application placed on hold";
        }

        const residentName = residentUser.fullname || residentUser.username;
        const logActivitySql = `
          INSERT INTO activity_logs (resident_id, resident_name, action, performed_by, performed_by_role, details)
          VALUES (?, ?, ?, ?, ?, ?)
        `;
        db.query(
          logActivitySql,
          [id, residentName, action, performedBy || "Staff", performedByRole || null, details],
          (actErr) => {
            if (actErr) {
              console.error("DB ERROR recording status activity log:", actErr);
            }
          }
        );
      }
    });

    res.json({ success: true, message: "Resident status updated successfully" });
  });
});
// UPLOAD RESIDENT CREDENTIAL
app.post("/upload-credential", requireAuth, upload.single("file"), (req, res) => {
  const { userId, type, isRenewal } = req.body;
  if (!req.file || !userId || !type) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }
  if (req.auth.role === "resident" && Number(userId) !== Number(req.auth.id)) {
    return res.status(403).json({ success: false, message: "Cannot upload files for another user." });
  }

  const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(req.file.originalname)}`;
  const sql = "INSERT INTO uploads (user_id, type, filename, original_name, mime_type, file_data) VALUES (?, ?, ?, ?, ?, ?)";
  db.query(
    sql,
    [userId, type, uniqueFilename, req.file.originalname, req.file.mimetype || "application/octet-stream", req.file.buffer],
    (err, result) => {
    if (err) {
      console.error("DB ERROR saving upload:", err);
      return res.status(500).json({ success: false, message: err.message });
    }

    const renewalSubmitted = isRenewal === "true" || isRenewal === true;
    if (renewalSubmitted || type === "grades" || type === "studentId") {
      db.query("SELECT fullname, username, approved FROM users WHERE id = ?", [userId], (userErr, userRows) => {
        if (!userErr && userRows && userRows.length > 0) {
          const residentUser = userRows[0];
          if (renewalSubmitted || residentUser.approved === 1) {
            const residentName = residentUser.fullname || residentUser.username;
            const docLabel = type === "grades" ? "Grades" : type === "studentId" ? "Student ID" : type;
            const logActivitySql = `
              INSERT INTO activity_logs (resident_id, resident_name, action, performed_by, performed_by_role, details)
              VALUES (?, ?, 'renewed', ?, 'resident', ?)
            `;
            db.query(
              logActivitySql,
              [userId, residentName, residentName, `Submitted renewal document (${docLabel})`],
              (actErr) => {
                if (actErr) {
                  console.error("DB ERROR recording renewal activity log:", actErr);
                }
              }
            );
          }
        }
      });
    }

    res.json({
      success: true,
      message: "File uploaded successfully",
      file: {
        id: result.insertId,
        user_id: userId,
        type,
        filename: uniqueFilename,
        original_name: req.file.originalname
      }
    });
  });
});

// FETCH RESIDENT CREDENTIALS
app.get("/resident-uploads/:userId", requireAuth, (req, res) => {
  const { userId } = req.params;
  if (req.auth.role === "resident" && Number(userId) !== Number(req.auth.id)) {
    return res.status(403).json({ success: false, message: "Access denied." });
  }
  const sql = "SELECT id, user_id, type, filename, original_name, mime_type, uploaded_at FROM uploads WHERE user_id = ? ORDER BY uploaded_at DESC";
  db.query(sql, [userId], (err, result) => {
    if (err) {
      console.error("DB ERROR fetching uploads:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, uploads: result || [] });
  });
});

// FETCH ALL CREDENTIALS FOR NOTIFICATIONS
// FETCH ALL CREDENTIALS & EDIT REQUESTS FOR NOTIFICATIONS
app.get("/all-uploads", requireRole("admin", "member"), (req, res) => {
  const sql = `
    SELECT id, user_id, notification_type, category, filename, details, uploaded_at, username
    FROM (
      SELECT u.id, u.user_id, 'upload' AS notification_type, u.type AS category, u.filename, u.original_name AS details, u.uploaded_at, users.username
      FROM uploads u
      JOIN users ON u.user_id = users.id
      
      UNION ALL
      
      SELECT r.id, r.user_id, 'edit_request' AS notification_type, r.status AS category, NULL AS filename, NULL AS details, r.created_at AS uploaded_at, r.username
      FROM edit_requests r
    ) AS combined
    ORDER BY uploaded_at DESC
    LIMIT 30
  `;
  db.query(sql, (err, results) => {
    if (err) {
      console.error("DB ERROR fetching combined notifications:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, uploads: results || [] });
  });
});

// SUBMIT AN EDIT REQUEST FOR MEMBER
app.post("/edit-requests", requireRole("member"), (req, res) => {
  const userId = req.auth.id;
  const username = req.auth.username;
  const checkSql = "SELECT * FROM edit_requests WHERE user_id = ? AND (status = 'pending' OR status = 'approved')";
  db.query(checkSql, [userId], (err, results) => {
    if (err) {
      console.error("DB ERROR checking edit requests:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    if (results.length > 0) {
      return res.json({ success: true, request: results[0] });
    }
    
    const insertSql = "INSERT INTO edit_requests (user_id, username, status) VALUES (?, ?, 'pending')";
    db.query(insertSql, [userId, username], (err, insertResult) => {
      if (err) {
        console.error("DB ERROR inserting edit request:", err);
        return res.status(500).json({ success: false, message: err.message });
      }
      res.json({ success: true, requestId: insertResult.insertId });
    });
  });
});

// CHECK STATUS OF EDIT REQUEST FOR A MEMBER
app.get("/edit-requests/status/:userId", requireRole("admin", "member"), (req, res) => {
  const { userId } = req.params;
  if (req.auth.role === "member" && Number(userId) !== Number(req.auth.id)) {
    return res.status(403).json({ success: false, message: "Access denied." });
  }
  const sql = "SELECT * FROM edit_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1";
  db.query(sql, [userId], (err, results) => {
    if (err) {
      console.error("DB ERROR fetching edit request status:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    if (results.length === 0) {
      return res.json({ success: true, status: 'none' });
    }
    res.json({ success: true, status: results[0].status });
  });
});

// FETCH ALL EDIT REQUESTS FOR ADMIN
app.get("/edit-requests", requireRole("admin"), (req, res) => {
  const sql = "SELECT * FROM edit_requests ORDER BY created_at DESC";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("DB ERROR fetching edit requests:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, requests: results || [] });
  });
});

// REJECT AN EDIT REQUEST
app.post("/edit-requests/reject", requireRole("admin"), (req, res) => {
  const { requestId } = req.body;
  const sql = "UPDATE edit_requests SET status = 'rejected' WHERE id = ?";
  db.query(sql, [requestId], (err, result) => {
    if (err) {
      console.error("DB ERROR rejecting edit request:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "Request rejected successfully" });
  });
});

// APPROVE AN EDIT REQUEST (ADMIN AGREES)
app.post("/edit-requests/approve", requireRole("admin"), (req, res) => {
  const { requestId } = req.body;
  const sql = "UPDATE edit_requests SET status = 'approved' WHERE id = ?";
  db.query(sql, [requestId], (err, result) => {
    if (err) {
      console.error("DB ERROR approving edit request:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "Request approved successfully" });
  });
});

// RECORD LOGOUT TIMESTAMP
app.post("/logout-log", requireAuth, (req, res) => {
  const { logId } = req.body;
  if (!logId) return res.json({ success: true });

  const getUserSql = "SELECT user_id FROM sk_logs WHERE id = ?";
  db.query(getUserSql, [logId], (getErr, getResults) => {
    if (getErr || getResults.length === 0) {
      console.error("Error finding user for log ID:", logId, getErr);
      const sql = "UPDATE sk_logs SET time_out = CURRENT_TIMESTAMP WHERE id = ?";
      db.query(sql, [logId], (err) => {
        if (err) console.error("DB ERROR updating logout log fallback:", err);
        return res.json({ success: true });
      });
      return;
    }

    const userId = getResults[0].user_id;

    // Reset edit requests status to 'none' on logout
    const resetSql = "UPDATE edit_requests SET status = 'none' WHERE user_id = ?";
    db.query(resetSql, [userId], (resetErr) => {
      if (resetErr) {
        console.error("DB ERROR resetting edit request status on logout:", resetErr);
      }

      const sql = "UPDATE sk_logs SET time_out = CURRENT_TIMESTAMP WHERE id = ?";
      db.query(sql, [logId], (err, result) => {
        if (err) {
          console.error("DB ERROR updating logout log:", err);
          return res.status(500).json({ success: false });
        }
        res.json({ success: true });
      });
    });
  });
});

// CLEAR ACTIVE SESSIONS / ALL LOGS (FOR ADMIN)
app.post("/sk-logs/clear-active", requireRole("admin"), (req, res) => {
  if (req.body?.all || req.query?.all === "true") {
    const sql = "DELETE FROM sk_logs";
    db.query(sql, (err, result) => {
      if (err) {
        console.error("DB ERROR clearing all logs:", err);
        return res.status(500).json({ success: false, message: err.message });
      }
      return res.json({ success: true, message: "All SK logs cleared successfully" });
    });
    return;
  }

  const sql = "UPDATE sk_logs SET time_out = CURRENT_TIMESTAMP WHERE time_out IS NULL";
  db.query(sql, (err, result) => {
    if (err) {
      console.error("DB ERROR clearing active logs:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "Active sessions cleared successfully" });
  });
});

// CLEAR ALL SK LOGS (FOR ADMIN)
app.post("/sk-logs/clear-all", requireRole("admin"), (req, res) => {
  const sql = "DELETE FROM sk_logs";
  db.query(sql, (err, result) => {
    if (err) {
      console.error("DB ERROR clearing all logs:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "All SK logs cleared successfully" });
  });
});

// CREATE MEMBER ACCOUNT (FOR ADMIN)
app.post("/create-account", requireRole("admin"), (req, res) => {
  const { fullname, username, password } = req.body;

  if (!fullname || !username || !password) {
    return res.status(400).json({ success: false, message: "Name, username, and password are required." });
  }

  const checkSql = "SELECT id FROM users WHERE username = ?";
  db.query(checkSql, [username], (checkErr, checkResult) => {
    if (checkErr) {
      console.error("DB ERROR checking username:", checkErr);
      return res.status(500).json({ success: false, message: "Database error: " + checkErr.message });
    }

    if (checkResult.length > 0) {
      return res.status(409).json({ success: false, message: "Username already exists." });
    }

    const email = `${username}@member.local`;
    const hashedPassword = hashPassword(password);
    const sql = `INSERT INTO users (
      username,
      password,
      role,
      email,
      fullname,
      age,
      birthdate,
      contact_number,
      backup_contact_number,
      approved,
      must_change_password
    ) VALUES (?, ?, 'member', ?, ?, 0, '2000-01-01', 'N/A', 'N/A', 1, 1)`;

    db.query(sql, [username, hashedPassword, email, fullname], (err, result) => {
      if (err) {
        console.error("DB ERROR creating member account:", err);
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ success: false, message: "Username or email already exists." });
        }
        return res.status(500).json({ success: false, message: "Database error: " + err.message });
      }

      console.log("MEMBER ACCOUNT CREATED SUCCESSFULLY:", username);
      res.json({ success: true, message: "Member account created successfully!" });
    });
  });
});

// FETCH SK LOGS
app.get("/sk-logs", requireRole("admin", "member"), (req, res) => {
  const sql = `
    SELECT
      l.id,
      l.user_id,
      l.username,
      COALESCE(NULLIF(u_id.role, ''), NULLIF(u_name.role, ''), NULLIF(l.role, '')) AS role,
      COALESCE(u_id.fullname, u_name.fullname) AS fullname,
      l.time_in,
      l.time_out
    FROM sk_logs l
    LEFT JOIN users u_id ON l.user_id = u_id.id
    LEFT JOIN users u_name ON l.username = u_name.username
    ORDER BY l.time_in DESC
  `;
  db.query(sql, (err, results) => {
    if (err) {
      console.error("DB ERROR fetching sk logs:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, logs: results || [] });
  });
});

// FETCH ACTIVITY LOGS (ACCEPTED, REJECTED, ON HOLD, RENEWED)
app.get("/activity-logs", requireRole("admin", "member"), (req, res) => {
  const sql = `
    SELECT
      a.id,
      a.resident_id,
      COALESCE(u.fullname, a.resident_name) AS resident_name,
      u.username AS resident_username,
      a.action,
      a.performed_by,
      a.performed_by_role,
      a.details,
      a.created_at
    FROM activity_logs a
    LEFT JOIN users u ON a.resident_id = u.id
    ORDER BY a.created_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) {
      console.error("DB ERROR fetching activity logs:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, activities: results || [] });
  });
});

// CLEAR ACTIVITY LOGS (FOR ADMIN)
app.post("/activity-logs/clear", requireRole("admin"), (req, res) => {
  const sql = "DELETE FROM activity_logs";
  db.query(sql, (err) => {
    if (err) {
      console.error("DB ERROR clearing activity logs:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "All activity logs cleared successfully" });
  });
});

// POST ANNOUNCEMENT API
app.post("/announcements", requireRole("admin"), (req, res) => {
  const { title, message, targetAudience, sendEmail, sendDisbursement } = req.body;

  if (!title || !message || !targetAudience) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  if (!sendEmail && !sendDisbursement) {
    return res.status(400).json({ success: false, message: "Must select at least one sending method (Email or Disbursement)" });
  }

  const sendingMethod = (sendEmail && sendDisbursement) ? "both" : sendEmail ? "email" : "disbursement";

  const insertSql = "INSERT INTO announcements (title, message, target_audience, sending_method) VALUES (?, ?, ?, ?)";
  db.query(insertSql, [title, message, targetAudience, sendingMethod], (err, result) => {
    if (err) {
      console.error("DB ERROR saving announcement:", err);
      return res.status(500).json({ success: false, message: "Database error: " + err.message });
    }

    if (sendEmail) {
      let emailQuery = "SELECT email FROM users WHERE role = 'resident'";
      const queryParams = [];

      if (targetAudience === "approved") {
        emailQuery = "SELECT email FROM users WHERE role = 'resident' AND approved = 1";
      }

      db.query(emailQuery, queryParams, async (emailErr, emailResults) => {
        if (emailErr) {
          console.error("DB ERROR fetching recipient emails:", emailErr);
          return res.json({ success: true, message: "Announcement posted, but email retrieval failed." });
        }

        const emails = (emailResults || []).map(row => row.email).filter(Boolean);
        sendAnnouncementNotification(emails, title, message).catch((emailErr) => {
          console.error("Failed to send announcement emails:", emailErr);
        });

        res.json({
          success: true,
          message: `Announcement posted successfully! Emailed to ${emails.length} recipient(s).`
        });
      });
    } else {
      res.json({ success: true, message: "Announcement posted successfully to Disbursement board." });
    }
  });
});

// GET RESIDENT ANNOUNCEMENTS API
app.get("/announcements/resident/:userId", requireAuth, (req, res) => {
  const { userId } = req.params;
  if (req.auth.role === "resident" && Number(userId) !== Number(req.auth.id)) {
    return res.status(403).json({ success: false, message: "Access denied." });
  }

  const userSql = "SELECT approved FROM users WHERE id = ? AND role = 'resident'";
  db.query(userSql, [userId], (userErr, userResult) => {
    if (userErr) {
      console.error("DB ERROR fetching user approval status:", userErr);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (!userResult || userResult.length === 0) {
      return res.status(404).json({ success: false, message: "Resident not found" });
    }

    const isApproved = userResult[0].approved === 1 ? 1 : 0;

    const annSql = `
      SELECT * FROM announcements 
      WHERE (sending_method = 'disbursement' OR sending_method = 'both')
        AND (target_audience = 'all' OR (target_audience = 'approved' AND ? = 1))
      ORDER BY created_at DESC
    `;

    db.query(annSql, [isApproved], (annErr, annResults) => {
      if (annErr) {
        console.error("DB ERROR fetching resident announcements:", annErr);
        return res.status(500).json({ success: false, message: annErr.message });
      }

      res.json({ success: true, announcements: annResults || [] });
    });
  });
});

// GET ALL ANNOUNCEMENTS API (FOR ADMIN)
app.get("/announcements", requireRole("admin"), (req, res) => {
  const sql = "SELECT * FROM announcements ORDER BY created_at DESC";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("DB ERROR fetching announcements:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, announcements: results || [] });
  });
});

// DELETE ANNOUNCEMENT API (FOR ADMIN)
app.delete("/announcements/:id", requireRole("admin"), (req, res) => {
  const { id } = req.params;
  const sql = "DELETE FROM announcements WHERE id = ?";
  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("DB ERROR deleting announcement:", err);
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, message: "Announcement deleted successfully" });
  });
});

// Serve built frontend (dist/) so the app can also be opened directly on port 5000
const frontendDistDir = path.resolve(__dirname, "../../dist");
if (fs.existsSync(frontendDistDir)) {
  app.use(express.static(frontendDistDir));
  app.use((req, res, next) => {
    if (req.method === "GET" && !req.isApiRequest && !req.path.startsWith("/uploads")) {
      return res.sendFile(path.join(frontendDistDir, "index.html"));
    }
    next();
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`  Local:   http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  Object.values(nets).forEach((ifaceList) => {
    (ifaceList || []).forEach((iface) => {
      if (iface.family === "IPv4" && !iface.internal) {
        console.log(`  Network: http://${iface.address}:${PORT}  (share this link on the same Wi-Fi)`);
      }
    });
  });
});