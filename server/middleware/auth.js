import jwt from "jsonwebtoken";
import { one } from "../config/db.js";
export const fields =
  'id,name,email,phone,city,role,"bloodGroup",available,"lastDonationDate"';
export async function requireAuth(req, res, next) {
  let payload;
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "bloodlink-api",
      audience: "bloodlink-client",
    });
  } catch {
    return res.status(401).json({ message: "Please sign in again." });
  }
  try {
    req.user = await one(
      "SELECT " + fields + " FROM users WHERE id=$1 AND active",
      [payload.sub],
    );
    if (!req.user)
      return res.status(401).json({ message: "Account unavailable" });
    next();
  } catch (err) {
    next(err);
  }
}
export function optionalAuth(req, res, next) {
  return req.headers.authorization ? requireAuth(req, res, next) : next();
}
