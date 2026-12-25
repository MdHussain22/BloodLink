import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { one } from "../config/db.js";
import { validate } from "../middleware/validate.js";
import { registerSchema, loginSchema } from "../utils/schemas.js";
import { requireAuth, fields } from "../middleware/auth.js";

const router = Router();
function issueToken(user) {
  return jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "2h",
    issuer: "bloodlink-api",
    audience: "bloodlink-client",
  });
}
router.post("/register", validate(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password, role, bloodGroup, city, phone } = req.body;
    const user = await one(
      'INSERT INTO users(name,email,password_hash,role,"bloodGroup",city,phone) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING ' +
        fields,
      [
        name,
        email.toLowerCase(),
        await bcrypt.hash(password, 12),
        role,
        bloodGroup,
        city,
        phone,
      ],
    );
    res.status(201).json({ token: issueToken(user), user });
  } catch (err) {
    next(err);
  }
});

router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const row = await one(
      "SELECT " +
        fields +
        ",password_hash FROM users WHERE email=$1 AND active",
      [req.body.email.toLowerCase()],
    );
    const { password_hash, ...user } = row || {};
    if (!row || !(await bcrypt.compare(req.body.password, password_hash))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    res.json({ token: issueToken(user), user });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req, res) =>
  res.json({ user: req.user }),
);
export default router;
