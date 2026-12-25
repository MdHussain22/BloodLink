import "dotenv/config";
import pg from "pg";
if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 10000,
  statement_timeout: 12000,
  enableChannelBinding: true,
});
pool.on("error", (err) => console.error("Database connection lost", err.code));
export async function one(sql, values) {
  return (await pool.query(sql, values)).rows[0];
}
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
