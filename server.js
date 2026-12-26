import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import apiRoutes from "./routes/api.js";
import { initDb } from "./db/pool.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));

app.use("/api", apiRoutes);
app.use(express.static(path.join(__dirname, "public")));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 4000;
if (!process.env.VERCEL) {
  initDb().finally(() => {
    app.listen(PORT, () => {
      console.log(`PDC22_Outreach (RouteWeaver) running on http://localhost:${PORT}`);
    });
  });
}

export default app;
