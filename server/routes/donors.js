import { Router } from "express";
import { one, pool } from "../config/db.js";
import { requireAuth, fields } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { donorProfileSchema, availabilitySchema } from "../utils/schemas.js";
import { donorGroupsFor, cooldownDate } from "../utils/matching.js";
const router = Router();
router.use(requireAuth);
router.patch("/me", validate(donorProfileSchema), async (req, res, next) => {
  try {
    const { name, city, phone, bloodGroup, lastDonationDate } = req.body;
    const user = await one(
      `UPDATE users SET name=coalesce($2,name),city=coalesce($3,city),phone=coalesce($4,phone),
  "bloodGroup"=coalesce($5,"bloodGroup"),"lastDonationDate"=coalesce($6,"lastDonationDate") WHERE id=$1 RETURNING ` +
        fields,
      [req.user.id, name, city, phone, bloodGroup, lastDonationDate],
    );
    res.json({ user });
  } catch (e) {
    next(e);
  }
});
router.patch(
  "/availability",
  validate(availabilitySchema),
  async (req, res, next) => {
    try {
      if (req.user.role === "requester")
        return res
          .status(403)
          .json({ message: "A donor account is required." });
      res.json(
        await one(
          "UPDATE users SET available=$2 WHERE id=$1 RETURNING available",
          [req.user.id, req.body.available],
        ),
      );
    } catch (e) {
      next(e);
    }
  },
);
export const candidates = `FROM users WHERE active AND available AND role IN ('both','donor')
 AND id<>$1 AND lower(city)=lower($2) AND "bloodGroup"=ANY($3::text[])
 AND ("lastDonationDate" IS NULL OR "lastDonationDate"<=$4)`;
export const params = (r) => [
  r.requester,
  r.city,
  donorGroupsFor(r.bloodGroup),
  cooldownDate(),
];
router.get("/matches", async (req, res, next) => {
  try {
    const r = await one(
      "SELECT * FROM requests WHERE _id=$1 AND requester=$2 AND status='open'",
      [req.query.requestId, req.user.id],
    );
    if (!r) return res.status(404).json({ message: "Open request not found." });
    const result = await pool.query(
      "SELECT count(*)::int AS count " + candidates,
      params(r),
    );
    res.json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});
export default router;
