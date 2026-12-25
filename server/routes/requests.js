import { Router } from "express";
import { pool, transaction } from "../config/db.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { requestSchema } from "../utils/schemas.js";
import { candidates, params } from "./donors.js";
import { cooldownDate, donorGroupsFor } from "../utils/matching.js";

const router = Router();
router.post(
  "/",
  requireAuth,
  validate(requestSchema),
  async (req, res, next) => {
    if (req.user.role === "donor")
      return res
        .status(403)
        .json({ message: "A requester account is required." });
    try {
      const { bloodGroup, units, hospital, hospitalAddress, city, notes } =
        req.body;
      const result = await transaction(async (db) => {
        const {
          rows: [request],
        } = await db.query(
          `INSERT INTO requests(requester,"bloodGroup",units,hospital,"hospitalAddress",city,notes)
   VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [
            req.user.id,
            bloodGroup,
            units,
            hospital,
            hospitalAddress,
            city,
            notes,
          ],
        );
        const alerts = await db.query(
          `INSERT INTO notifications(recipient,request,title,message)
   SELECT id,$5,'New request in your city',$6 ` + candidates,
          [
            ...params(request),
            request._id,
            bloodGroup + " requested at " + hospital + ", " + city,
          ],
        );
        return { request, potentialDonorsNotified: alerts.rowCount };
      });
      res.status(201).json(result);
    } catch (e) {
      next(e);
    }
  },
);

function eligible(user, r) {
  return Boolean(
    user?.available &&
    user.role !== "requester" &&
    user.id !== r.requester &&
    user.city.toLowerCase() === r.city.toLowerCase() &&
    donorGroupsFor(r.bloodGroup).includes(user.bloodGroup) &&
    (!user.lastDonationDate || user.lastDonationDate <= cooldownDate()),
  );
}

router.get(["/", "/:id"], optionalAuth, async (req, res, next) => {
  try {
    const id = req.user?.id;
    const { rows } = await pool.query(
      `SELECT r.*,
   CASE WHEN r.status='accepted' AND $1 IN(r.donor,r.requester) THEN
    json_build_object('requester',json_build_object('name',a.name,'phone',a.phone,'email',a.email),
    'donor',json_build_object('name',b.name,'phone',b.phone,'email',b.email)) END AS contacts
   FROM requests r JOIN users a ON a.id=r.requester LEFT JOIN users b ON b.id=r.donor
   WHERE (r.status IN ('open','accepted') OR $1 IN (r.requester,r.donor))
   AND ($2::uuid IS NULL OR r._id=$2) AND ($3::text IS NULL OR lower(r.city)=lower($3))
   ORDER BY (coalesce($1 IN(r.requester,r.donor),false) AND r.status IN ('accepted','open')) DESC,r."createdAt" DESC LIMIT 100`,
      [id, req.params.id, req.query.city || null],
    );
    const requests = rows.map((r) => {
      const isRequester = id === r.requester,
        isAcceptedDonor = id === r.donor;
      const isParticipant = isRequester || isAcceptedDonor;
      const canAccept = r.status === "open" && eligible(req.user, r);
      const { requester, donor, contacts, notes, hospitalAddress, ...summary } =
        r;
      return {
        ...summary,
        viewer: { isRequester, isAcceptedDonor, isParticipant, canAccept },
        ...(isParticipant ? { notes, hospitalAddress } : {}),
        ...(contacts ? { contacts } : {}),
      };
    });
    if (!req.params.id) return res.json(requests);
    if (!requests.length)
      return res.status(404).json({ message: "Request unavailable." });
    res.json({ request: requests[0] });
  } catch (e) {
    next(e);
  }
});

const changes = {
  accept: [
    "accepted",
    "A donor responded",
    "Open the request to contact your match.",
  ],
  cancel: [
    "cancelled",
    "Request cancelled",
    "The requester cancelled the request.",
  ],
  fulfill: [
    "fulfilled",
    "Request completed",
    "The requester marked this request as completed.",
  ],
};
for (const [action, [status, title, message]] of Object.entries(changes)) {
  router.post("/:id/" + action, requireAuth, async (req, res, next) => {
    try {
      const result = await transaction(async (db) => {
        const {
          rows: [r],
        } = await db.query("SELECT * FROM requests WHERE _id=$1 FOR UPDATE", [
          req.params.id,
        ]);
        if (!r) return null;
        if (action === "accept") {
          if (r.status !== "open") return null;
          const {
            rows: [user],
          } = await db.query(
            "SELECT " +
              'id,role,city,available,"bloodGroup","lastDonationDate" FROM users WHERE id=$1 AND active FOR SHARE',
            [req.user.id],
          );
          if (!eligible(user, r)) return null;
          r.donor = user.id;
        } else if (
          r.requester !== req.user.id ||
          !(
            r.status === "accepted" ||
            (action === "cancel" && r.status === "open")
          )
        )
          return null;
        await db.query(
          'UPDATE requests SET status=$1,donor=$2,"updatedAt"=now() WHERE _id=$3',
          [status, r.donor, r._id],
        );
        const recipient = action === "accept" ? r.requester : r.donor;
        if (recipient)
          await db.query(
            "INSERT INTO notifications(recipient,request,title,message) VALUES($1,$2,$3,$4)",
            [recipient, r._id, title, message],
          );
        return { id: r._id, status };
      });
      if (!result)
        return res
          .status(409)
          .json({
            message: "Request unavailable or you cannot perform this action.",
          });
      res.json({ request: result });
    } catch (e) {
      next(e);
    }
  });
}
export default router;
