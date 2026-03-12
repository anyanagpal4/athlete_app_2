import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database("scout.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS athletes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sport TEXT NOT NULL,
    grad_year TEXT NOT NULL,
    video_url TEXT NOT NULL,
    bio TEXT,
    stats_json TEXT DEFAULT 'GPA: 3.5, Vertical: 30in'
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/signup", (req, res) => {
    const { name, sport, grad_year, video_url, bio } = req.body;
    try {
      const stmt = db.prepare(
        "INSERT INTO athletes (name, sport, grad_year, video_url, bio) VALUES (?, ?, ?, ?, ?)"
      );
      const info = stmt.run(name, sport, grad_year, video_url, bio);
      res.json({ id: info.lastInsertRowid });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to create profile" });
    }
  });

  app.get("/api/athlete/:id", (req, res) => {
    try {
      const stmt = db.prepare("SELECT * FROM athletes WHERE id = ?");
      const athlete = stmt.get(req.params.id);
      if (!athlete) {
        return res.status(404).json({ error: "Athlete not found" });
      }
      res.json(athlete);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  app.get("/api/search", (req, res) => {
    const query = req.query.q as string;
    try {
      const stmt = db.prepare(
        "SELECT id, name, sport, grad_year FROM athletes WHERE name LIKE ? OR sport LIKE ? LIMIT 20"
      );
      const results = stmt.all(`%${query}%`, `%${query}%`);
      res.json(results);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Search failed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();