import { Router } from "express";
import { one, pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
const router = Router();
router.use(requireAuth);
router.get("/", async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT _id,title,message,request,"createdAt","readAt" FROM notifications WHERE recipient=$1 ORDER BY "createdAt" DESC LIMIT 100',
      [req.user.id],
    );
    res.json({ notifications: result.rows });
  } catch (e) {
    next(e);
  }
});
router.patch("/:id/read", async (req, res, next) => {
  try {
    const notification = await one(
      'UPDATE notifications SET "readAt"=now() WHERE _id=$1 AND recipient=$2 RETURNING *',
      [req.params.id, req.user.id],
    );
    if (!notification) return res.sendStatus(404);
    res.json({ notification });
  } catch (e) {
    next(e);
  }
});
export default router;
