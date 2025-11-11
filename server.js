const express = require("express");
const mysql = require("mysql2");
const bodyParser = require("body-parser");
const mqtt = require("mqtt");
const WebSocket = require("ws");
const fs = require("fs");

const app = express();
app.use(bodyParser.json());

// ====== KONEKSI DATABASE ======
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "itenas23", // sesuaikan
  database: "sensor_db"
});

db.connect((err) => {
  if (err) throw err;
  console.log("Koneksi ke MySQL berhasil!");
});

// ====== MQTT CONFIGURATION ======
const mqttClient = mqtt.connect("mqtt://broker.hivemq.com");

mqttClient.on("connect", () => {
  console.log("Terhubung ke broker MQTT");
  mqttClient.subscribe("esp32/dht");
});

// ====== SERVER & WEBSOCKET ======
const server = app.listen(3000, () => console.log("Server berjalan di http://localhost:3000"));
const wss = new WebSocket.Server({ server });

let lastMessage = {}; // simpan data terakhir dari MQTT

// Saat pesan diterima dari ESP32
mqttClient.on("message", (topic, message) => {
  if (topic === "esp32/dht") {
    const data = JSON.parse(message.toString());
    console.log("Data diterima dari ESP32:", data);

    // Simpan ke database
    const sql = "INSERT INTO data_sensor (suhu, humidity, lux) VALUES (?, ?, ?)";
    db.query(sql, [data.suhu, data.humidity, data.lux || 0], (err) => {
      if (err) throw err;
      console.log("Data tersimpan di database!");
    });

    // Simpan data terakhir untuk endpoint /realtime
    lastMessage = data;

    // Kirim realtime ke semua client WebSocket
    wss.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    });
  }
});

// ====== API JSON OUTPUT ======
app.get("/api/data", (req, res) => {
  db.query("SELECT * FROM data_sensor", (err, results) => {
    if (err) throw err;

    const suhuMax = Math.max(...results.map(r => r.suhu));
    const suhuMin = Math.min(...results.map(r => r.suhu));
    const suhuRata = (results.reduce((sum, r) => sum + r.suhu, 0) / results.length).toFixed(2);

    res.json({
      suhumax: suhuMax,
      suhumin: suhuMin,
      suhurata: suhuRata,
      nilai_suhu_max_humid_max: results,
      month_year_max: results.map(r => ({
        month_year: new Date(r.timestamp).getMonth() + 1 + "-" + new Date(r.timestamp).getFullYear()
      }))
    });
  });
});

// ====== API REALTIME TERAKHIR ======
app.get("/realtime", (req, res) => {
  res.json({ value: lastMessage });
});

// ====== API UNTUK DATA HISTORY (10 DATA TERAKHIR) ======
app.get("/api/history", (req, res) => {
  const sql = "SELECT * FROM data_sensor ORDER BY timestamp DESC LIMIT 10";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Gagal mengambil data historis:", err);
      return res.status(500).json({ error: "Gagal mengambil data" });
    }

    // Format data agar sesuai kebutuhan frontend
    const data = results.map(row => ({
      waktu: new Date(row.timestamp).toLocaleString("id-ID"),
      suhu: row.suhu,
      humidity: row.humidity,
      lux: row.lux
    }));

    res.json({ data });
  });
});


// ====== STATIC FRONTEND ======
app.use(express.static("frontend-sensor"));
