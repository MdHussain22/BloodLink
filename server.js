import "dotenv/config";

import app from "./server/app.js";
import { pool } from "./server/config/db.js";

const port = Number(process.env.PORT || 5000);

pool
  .query("SELECT id FROM users LIMIT 0")
  .then(() =>
    app.listen(port, () =>
      console.log(`BloodLink API: http://localhost:${port}/api/health`),
    ),
  )
  .catch((error) => {
    console.error("Startup failed:", error.code);
    process.exit(1);
  });
