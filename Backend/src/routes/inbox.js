const mongoose = require("mongoose");
const crypto = require("node:crypto");
const { ObjectId } = mongoose.Types;
const schema = new mongoose.Schema({
  recipient: { type: String, required: true },
  title: String,
  body: String,
  kind: String,
  cup: String,
  read: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false },
  stamp: Date,
  dedupe: String,
});
schema.index({ recipient: 1, hidden: 1, _id: -1 });
schema.index({ recipient: 1, dedupe: 1 }, { unique: true });
const Notice =
  mongoose.models.BatBallNotice || mongoose.model("BatBallNotice", schema);
const secret = crypto.randomBytes(32);
const room = (id) =>
  crypto.createHmac("sha256", secret).update(String(id)).digest("hex");
let ns;
function changed(id) {
  ns?.to(room(id)).emit("refresh");
}
async function safe(job) {
  try {
    await job();
  } catch (e) {
    console.error("Inbox delivery failed", e.name, e.code);
  }
}
async function send(
  ids,
  title,
  body,
  kind,
  cup,
  dedupe = new ObjectId().toString(),
) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return;
  const stamp = new Date();
  const result = await Notice.bulkWrite(
    unique.map((recipient) => ({
      updateOne: {
        filter: { recipient, dedupe },
        update: {
          $setOnInsert: {
            recipient,
            dedupe,
            title,
            body,
            kind,
            cup: cup ? String(cup) : "",
            read: false,
            hidden: false,
            stamp,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  for (const i of Object.keys(result.upsertedIds)) changed(unique[+i]);
}
async function tournament(t, title, kind, options = {}) {
  const filter = {
    tournament: t._id,
    status: options.entry
      ? { $in: ["APPROVED", "REJECTED"] }
      : options.cancel
        ? { $in: ["PENDING", "APPROVED"] }
        : "APPROVED",
  };
  if (options.entry) filter._id = options.entry;
  if (options.ids) filter._id = { $in: options.ids.filter(Boolean) };
  const entries = await mongoose
    .model("TeamApplication")
    .find(filter)
    .select("applicant savedIds teamName")
    .lean();
  const ids = entries.flatMap((a) => [
    a.applicant,
    ...(options.entry ? [] : a.savedIds || []),
  ]);
  await send(
    ids,
    title,
    [
      t.tournamentName,
      options.entry ? entries[0]?.teamName : null,
      options.text,
    ]
      .filter(Boolean)
      .join(" · "),
    kind,
    t._id,
    options.key,
  );
}
function mount(router, protect, User, channel) {
  const base = "/career/alerts";
  async function account(req, res, next) {
    res.set("Cache-Control", "private, no-store");
    try {
      const uid = req.firebaseUser?.uid;
      if (!uid) return res.sendStatus(401);
      const u = await User.findOne({
        firebaseUid: uid,
        accountStatus: "ACTIVE",
      })
        .select("_id")
        .lean();
      if (!u) return res.sendStatus(403);
      res.locals.inboxId = String(u._id);
      next();
    } catch {
      res.sendStatus(500);
    }
  }
  router.get(base, protect, account, async (req, res) => {
    try {
      const recipient = res.locals.inboxId;
      const group = channel(req).of("/inbox");
      if (ns !== group) {
        ns = group;
        group.on("connection", (socket) => {
          const key = socket.handshake.auth?.room;
          if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
            return socket.disconnect(true);
          socket.join(key);
        });
      }
      const query = { recipient, hidden: false };
      if (req.query.unread === "1") query.read = false;
      const limit = Math.min(
        200,
        Math.max(20, parseInt(req.query.limit, 10) || 20),
      );
      const [rows, count] = await Promise.all([
        req.query.count === "1"
          ? []
          : Notice.find(query)
              .sort({ _id: -1 })
              .limit(limit + 1)
              .select("kind title body cup stamp read")
              .lean(),
        Notice.countDocuments({ recipient, hidden: false, read: false }),
      ]);
      res.json({
        count,
        room: room(recipient),
        rows: rows.slice(0, limit),
        more: rows.length > limit,
      });
    } catch {
      res.sendStatus(500);
    }
  });
  router.post(base, protect, account, async (req, res) => {
    try {
      const recipient = res.locals.inboxId,
        { action, id } = req.body || {};
      if (action === "all")
        await Notice.updateMany(
          { recipient, hidden: false, read: false },
          { $set: { read: true } },
        );
      else {
        if (
          !["read", "delete"].includes(action) ||
          typeof id !== "string" ||
          !/^[a-f0-9]{24}$/i.test(id)
        )
          return res.sendStatus(400);
        const r = await Notice.updateOne(
          { _id: id, recipient, hidden: false },
          {
            $set:
              action === "read"
                ? { read: true }
                : { hidden: true, read: true, title: "", body: "", cup: "" },
          },
        );
        if (!r.matchedCount) return res.sendStatus(404);
      }
      changed(recipient);
      res.json({ ok: true });
    } catch {
      res.sendStatus(500);
    }
  });
}
function schedule(Tournament, participants) {
  let busy = false;
  async function scan() {
    if (busy || mongoose.connection.readyState !== 1) return;
    busy = true;
    try {
      const now = Date.now(),
        end = now + 1800000;
      const events = Tournament.collection.find(
        {
          status: { $in: ["LIVE", "CLOSED"] },
          fixtures69: { $elemMatch: { at: { $gt: now, $lte: end } } },
        },
        {
          projection: {
            fixtures69: 1,
            fixtureSeeds: 1,
            format: 1,
            tournamentName: 1,
            order76: 1,
          },
        },
      );
      for await (const t of events)
        for (const g of t.fixtures69) {
          if (
            g.removed ||
            g.status === "LIVE" ||
            g.status === "RESULT" ||
            !(g.at > now && g.at <= end)
          )
            continue;
          await safe(async () => {
            const ids = participants(t, g);
            if (!ids.every(Boolean)) return;
            await tournament(t, "Match starts soon", "reminder", {
              ids,
              key: [t._id, g.number, g.at, ...ids].join("-"),
              text: g.a + " vs " + g.b + " · " + g.time + " IST · " + g.ground,
            });
          });
        }
    } finally {
      busy = false;
    }
  }
  setInterval(() => safe(scan), 60000).unref();
}
module.exports = { mount, safe, send, tournament, schedule };
