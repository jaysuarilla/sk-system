const mysql = require("mysql2");
const conn = mysql.createConnection({host:"localhost",user:"root",password:"Ynew_123",database:"sk_system"});
conn.query("DESCRIBE users", (err, results) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(JSON.stringify(results, null, 2));
  conn.end();
});
