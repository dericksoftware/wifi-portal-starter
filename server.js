const express = require("express");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const PORT = process.env.PORT || 3000;
// 1. Create or open a permanent SQLite database file
const db = new DatabaseSync("wifi.db");

// 2. Create tables if they do not exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip TEXT,
    client_mac TEXT,
    phone TEXT,
    provider TEXT,
    bundle TEXT,
    amount INTEGER,
    status TEXT,
    expires_at TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

app.use(express.json());
app.use(express.static("public"));

// 3. Login API (checks admin email and password)
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;

  // Demo admin credentials (later you can store users in a database table)
  if (email === "admin@wifi.local" && password === "123456") {
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, message: "Invalid email or password" });
  }
});

// 4. Save new bundle payments permanently into wifi.db
function getExpirationISO(bundleText) {
  const now = Date.now();
  if (bundleText.includes("24 Hours")) {
    return new Date(now + 24 * 60 * 60 * 1000).toISOString();
  }
  if (bundleText.includes("1 Week")) {
    return new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (bundleText.includes("1 Month")) {
    return new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return new Date(now + 24 * 60 * 60 * 1000).toISOString();
}

app.post("/api/pay", (req, res) => {
  const { phone, provider, bundle, clientMac, clientIp } = req.body;
  const amount = parseInt(bundle.replace(/[^0-9]/g, ""), 10) || 0;
  const ip = clientIp || `192.168.1.${Math.floor(Math.random() * 200) + 50}`;
  const mac = clientMac || "00:00:00:00:00:00";
  const expiresAt = getExpirationISO(bundle);

  const insert = db.prepare(`
    INSERT INTO transactions (ip, client_mac, phone, provider, bundle, amount, status, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(ip, mac, phone, provider, bundle, amount, "Active", expiresAt);

  res.json({
    success: true,
    message: `Payment saved for ${phone}!`,
    session: { ip, client_mac: mac, phone, provider, bundle, amount, status: "Active", expires_at: expiresAt }
  });
});

// 5. Read all saved transactions from wifi.db for the dashboard
app.get("/api/dashboard", (req, res) => {
  const sessions = db.prepare("SELECT * FROM transactions ORDER BY id DESC").all();
  const totalRevenue = sessions.reduce((sum, item) => sum + item.amount, 0);

  res.json({
    activeClients: sessions.length,
    totalRevenue,
    sessions
  });
});
// Add a webhook endpoint that payment gateways call when a payment completes
app.post("/api/webhook/payment", (req, res) => {
  const { referenceId, status } = req.body;

  if (!referenceId || !status) {
    return res.status(400).json({ success: false, message: "Missing referenceId or status" });
  }

  const normalizedStatus = status.toUpperCase() === "PAID" ? "Active" : "Failed";

  console.log(`Webhook received for ${referenceId}: ${normalizedStatus}`);

  // Here is where you would also call your Router / RADIUS API to allow internet access
  res.json({ received: true });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
