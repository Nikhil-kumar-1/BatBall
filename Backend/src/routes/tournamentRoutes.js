const express = require("express");
const multer = require("multer");
const sharp = require("sharp");
const crypto = require("node:crypto");
const { z } = require("zod");
const cloudinary = require("../config/cloudinary");
const User = require("../models/User");
const Tournament = require("../models/Tournament");
const {
  protect,
  requireVerifiedEmail,
} = require("../middlewares/authMiddleware");
const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 1,
    fieldSize: 128 * 1024,
  },
}).single("banner");

const str = z.string().trim();
const amount = z.number().int().nonnegative();
const positive = z.number().int().positive();
const date = str.regex(/^\d{4}-\d{2}-\d{2}$/);
const input = z
  .object({
    tournamentName: str.min(3),
    organizerName: str.min(2),
    organizerPhone: str.regex(/^[6-9]\d{9}$/),
    state: str.min(1),
    district: str.min(1),
    village: str.min(1),
    groundName: str.min(1),
    groundAddress: str,
    pinCode: str,
    startDate: date,
    startTime: str.regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endDate: date,
    registrationDeadline: date,
    description: str,
    format: z.enum(["KNOCKOUT", "LEAGUE", "LEAGUE_KNOCKOUT"]),
    ballType: z.enum(["TENNIS", "LEATHER", "RUBBER"]),
    eligibility: z.enum(["OPEN", "SELECTED_VILLAGES", "VILLAGE_WISE"]),
    selectedVillages: z.array(str.min(1)),
    totalTeams: positive.min(2),
    overs: positive,
    squadSize: positive,
    playingPlayers: positive,
    substitutePlayers: amount,
    maxOversPerBowler: positive,
    allowSuperOver: z.boolean(),
    allowLastManBatting: z.boolean(),
    rules: z.array(str.min(1)),
    entryFee: amount,
    winnerPrize: amount,
    runnerUpPrize: amount,
    playerOfMatchPrize: amount,
    playerOfSeriesPrize: amount,
    bestBatsmanPrize: amount,
    bestBowlerPrize: amount,
    bestFielderPrize: amount,
    additionalRewards: str,
    acceptedTerms: z.literal(true),
  })
  .strict();

function uploadBanner(buffer, id) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "batball/tournament-banners",
        public_id: id,
        resource_type: "image",
        overwrite: false,
      },
      (err, result) => {
        if (err || !result?.secure_url?.startsWith("https://"))
          return reject(err || new Error("No banner URL"));
        resolve(result.secure_url);
      },
    );
    stream.on("error", reject);
    stream.end(buffer);
  });
}

router.post("/", protect, requireVerifiedEmail, async (req, res) => {
  const fail = (status, message) =>
    res.status(status).json({ success: false, message });
  const ok = (id, status = 200) =>
    res.status(status).json({ success: true, tournamentId: String(id) });
  let tournament;
  try {
    const owner = await User.findOne({
      firebaseUid: req.firebaseUser.uid,
      accountStatus: "ACTIVE",
    }).select("_id");
    if (!owner) return fail(403, "An active BatBall profile is required.");
    try {
      await new Promise((resolve, reject) =>
        upload(req, res, (err) => (err ? reject(err) : resolve())),
      );
    } catch (e) {
      return e.code === "LIMIT_FILE_SIZE"
        ? fail(413, "Use a banner up to 5 MB.")
        : fail(400, "Invalid upload. Select one banner and retry.");
    }
    let payload;
    try {
      payload = JSON.parse(req.body?.details);
    } catch {
      return fail(400, "Missing tournament details.");
    }
    const parsed = input.safeParse(payload);
    if (!parsed.success)
      return fail(
        400,
        "Check " +
          (parsed.error.issues[0]?.path.join(".") || "tournament details") +
          ".",
      );
    const data = parsed.data;
    // Identical retries from the same account should create only one record.
    const id = crypto
      .createHash("sha256")
      .update(JSON.stringify([String(owner._id), data]))
      .update(req.file?.buffer || "")
      .digest("hex")
      .slice(0, 24);
    if (await Tournament.exists({ _id: id, organizer: owner._id })) {
      if (await Tournament.exists({ _id: id, status: "CANCELLED" }))
        return fail(
          409,
          "This event was cancelled. Change the date or name to create another.",
        );
      return ok(id);
    }
    tournament = new Tournament({
      ...data,
      _id: id,
      organizer: owner._id,
      status: "OPEN",
    });
    await tournament.validate();
    const now = Date.now();
    if (Date.parse(data.startDate + "T" + data.startTime + ":00+05:30") <= now)
      return fail(400, "Choose a future start date and time (IST).");
    if (Date.parse(data.registrationDeadline + "T23:59:59.999+05:30") < now)
      return fail(400, "Registration deadline has passed.");
    if (req.file) {
      let banner;
      try {
        const img = sharp(req.file.buffer, { limitInputPixels: 40000000 });
        const meta = await img.metadata();
        if (!["jpeg", "png", "webp"].includes(meta.format))
          return fail(415, "Choose a JPG, PNG or WebP banner.");
        banner = await img
          .rotate()
          .resize({ width: 1600, withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();
      } catch {
        return fail(
          400,
          "Cannot read banner. Choose a smaller JPG, PNG or WebP.",
        );
      }
      try {
        tournament.bannerUri = await uploadBanner(banner, id);
      } catch {
        return fail(502, "Banner upload failed. Please retry.");
      }
    }
    await tournament.save();
    return ok(id, 201);
  } catch (e) {
    if (e.name === "ValidationError") {
      const key = Object.keys(e.errors)[0];
      return fail(
        400,
        "Please check " +
          key +
          ". " +
          (e.errors[key]?.kind === "user defined" ? e.errors[key].message : ""),
      );
    }
    if (
      e.code === 11000 &&
      tournament &&
      String(e.keyValue?._id) === String(tournament._id)
    )
      return ok(tournament._id);
    console.error("Tournament publish failed", e.name, e.code);
    return fail(
      500,
      "Unable to confirm publication. Retry with the same details.",
    );
  }
});
// Public tournament feed. Only explicitly selected fields leave the server.
router.get("/", async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 12);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 30
  )
    return res
      .status(400)
      .json({ success: false, message: "Invalid page or limit." });
  try {
    const now = Date.now();
    const rows = await Tournament.find({
      ...(req.query.latest === "1"
        ? {
            createdAt: {
              $gt: new Date(now - 72 * 3600000),
              $lte: new Date(now),
            },
          }
        : {}),
      status: { $in: ["OPEN", "LIVE", "CLOSED", "COMPLETED"] },
    })
      .select(
        "_id createdAt tournamentName bannerUri village district state groundName startDate startTime endDate registrationDeadline overs totalTeams ballType format eligibility selectedVillages entryFee winnerPrize runnerUpPrize additionalRewards squadSize playingPlayers status",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean();
    res.set("Cache-Control", "no-store");
    return res.json({
      success: true,
      serverTime: now,
      hasMore: rows.length > limit,
      tournaments: rows.slice(0, limit),
    });
  } catch (err) {
    console.error("Tournament listing failed", err.name);
    return res
      .status(500)
      .json({ success: false, message: "Could not load tournaments." });
  }
});

const mongoose = require("mongoose");
const applicationSchema = new mongoose.Schema(
  {
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
    },
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    teamName: { type: String, required: true },
    captain: { type: String, required: true },
    phone: { type: String, required: true },
    village: { type: String, required: true },
    district: { type: String, required: true },
    state: { type: String, required: true },
    savedCode: String,
    savedIds: [String],
    matchDayProofConfirmed: Boolean,
    reviewedBy: mongoose.Schema.Types.ObjectId,
    reviewedAt: Date,
    players: [
      {
        _id: false,
        name: String,
        village: String,
        district: String,
        state: String,
      },
    ],
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },
  },
  { timestamps: true },
);
applicationSchema.index({ tournament: 1, applicant: 1 }, { unique: true });
const Application =
  mongoose.models.TeamApplication ||
  mongoose.model("TeamApplication", applicationSchema);
const publicFields =
  "tournamentName bannerUri organizerName groundName groundAddress village district state startDate endDate startTime registrationDeadline description format ballType eligibility selectedVillages totalTeams overs squadSize playingPlayers substitutePlayers maxOversPerBowler allowSuperOver allowLastManBatting rules entryFee winnerPrize runnerUpPrize playerOfMatchPrize playerOfSeriesPrize bestBatsmanPrize bestBowlerPrize bestFielderPrize additionalRewards status";
const person = z
  .object({
    name: str.min(2).max(60),
    village: str.min(1).max(100),
    district: str.min(1).max(80),
    state: str.min(1).max(80),
  })
  .strict();
const SavedClub = require("../models/Team");
const linkSchema = z
  .object({
    code: z.string().trim().min(1).max(64),
    ids: z
      .array(z.string().regex(/^[a-f0-9]{24}$/i))
      .min(1)
      .max(100),
  })
  .strict();
function deny(message, status = 409) {
  throw Object.assign(new Error(message), { entryStatus: status });
}
const sameId = (a, b) => String(a) === String(b);
const clubQuery = (viewer) => ({
  status: "ACTIVE",
  $or: [{ owner: viewer._id }, { captain: viewer._id }],
});
router.get(
  "/:id/registration-teams",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    const { viewer, manager } = res.locals.ctx;
    if (!viewer || manager)
      return res
        .status(403)
        .json({ message: "Only eligible players can register." });
    try {
      const clubs = await SavedClub.find(clubQuery(viewer))
        .select("teamId teamLogo teamName captain players")
        .lean();
      const keys = clubs.flatMap((c) =>
        c.players.filter((p) => p.status === "ACTIVE").map((p) => p.player),
      );
      const users = await User.find({
        _id: { $in: keys },
        accountStatus: "ACTIVE",
      })
        .select(
          "name cricketId location.village location.state location.district privacy.showLocation",
        )
        .lean();
      const people = new Map(users.map((u) => [String(u._id), u]));
      const teams = clubs.map((c) => {
        const roster = c.players
          .filter((p) => p.status === "ACTIVE")
          .flatMap((p) => {
            const u = people.get(String(p.player));
            if (!u) return [];
            const addr =
              u.privacy?.showLocation || sameId(viewer._id, u._id)
                ? u.location
                : null;
            return [
              {
                id: String(u._id),
                code: u.cricketId,
                name: u.name,
                captain: sameId(u._id, c.captain),
                state: addr?.state || "",
                district: addr?.district || "",
                village: addr?.village || "",
              },
            ];
          })
          .sort((a, b) => Number(b.captain) - Number(a.captain));
        return { code: c.teamId, name: c.teamName, logo: c.teamLogo, roster };
      });
      res.json({ teams });
    } catch {
      res.status(500).json({ message: "Could not load teams." });
    }
  },
);
const identity = (p) =>
  JSON.stringify([p.name, p.village, p.district, p.state].map(normalizeName));
async function validateSquad(t, viewer, entry, session, editing) {
  const { saved, teamName, players } = entry;
  const previous = await Application.find({
    tournament: t._id,
    status: { $in: ["APPROVED", "PENDING"] },
  })
    .select("applicant teamName players savedCode savedIds")
    .session(session)
    .lean();
  const own = previous.find((r) => sameId(r.applicant, viewer._id));
  if (editing && own?.savedCode && own.savedCode !== saved?.code)
    deny("Edit using the originally registered team.");
  if (saved) {
    const club = await SavedClub.findOne({
      ...clubQuery(viewer),
      teamId: saved.code,
    })
      .session(session)
      .lean();
    if (!club)
      deny("Only the current owner or captain can submit this team.", 403);
    const members = new Set(
      club.players
        .filter((p) => p.status === "ACTIVE")
        .map((p) => String(p.player)),
    );
    if (
      saved.ids.length !== players.length ||
      new Set(saved.ids).size !== players.length ||
      saved.ids.some((k) => !members.has(k)) ||
      !sameId(club.captain, saved.ids[0]) ||
      club.teamName !== teamName
    )
      deny("Refresh the squad. Select active members with the captain first.");
    const users = await User.find({
      _id: { $in: saved.ids },
      accountStatus: "ACTIVE",
    })
      .select(
        "name location.village location.district location.state privacy.showLocation",
      )
      .session(session)
      .lean();
    saved.ids.forEach((key, i) => {
      const u = users.find((x) => sameId(x._id, key));
      if (!u || u.name.trim() !== players[i].name)
        deny("Player details changed. Reload your squad.");
      if (u.privacy?.showLocation || sameId(viewer._id, key)) {
        for (const k of ["village", "district", "state"])
          if (
            u.location?.[k]?.trim() &&
            normalizeName(u.location[k]) !== normalizeName(players[i][k])
          )
            deny(
              "Player " + (i + 1) + " must match the shared profile address.",
              400,
            );
      }
    });
  }
  const ids = new Set(saved?.ids || []);
  const names = new Set(players.map(identity));
  if (!saved && names.size !== players.length)
    deny("Duplicate player details. Check names and addresses.", 400);
  for (const r of previous) {
    if (sameId(r.applicant, viewer._id)) continue;
    if (
      (saved && r.savedCode === saved.code) ||
      normalizeName(r.teamName) === normalizeName(teamName)
    )
      deny("This team or team name is already registered.");
    if (
      r.savedIds?.length && saved
        ? r.savedIds.some((k) => ids.has(k))
        : r.players.some((p) => names.has(identity(p)))
    )
      deny(
        "A selected player already appears in another entry for this tournament.",
      );
  }
  return { savedCode: saved?.code || null, savedIds: saved?.ids || [] };
}

const registration = z
  .object({
    teamName: str.min(2).max(80),
    phone: str.regex(/^[6-9]\d{9}$/),
    players: z.array(person).min(1),
    saved: linkSchema.optional(),
    consent: z.literal(true),
    matchDayProofConfirmed: z.boolean().optional(),
  })
  .strict();
const normalizeName = (v) =>
  v.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
async function tournamentContext(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id))
      return res.status(400).json({ message: "Invalid tournament ID." });
    const t = await Tournament.findOne({
      _id: req.params.id,
      status: { $in: ["OPEN", "CLOSED", "LIVE", "COMPLETED"] },
    })
      .select(publicFields + " organizer applicationRevision")
      .lean();
    if (!t) return res.status(404).json({ message: "Tournament unavailable." });
    const viewer = req.firebaseUser?.uid
      ? await User.findOne({
          firebaseUid: req.firebaseUser.uid,
          accountStatus: "ACTIVE",
        })
          .select("_id role")
          .lean()
      : null;
    if (req.firebaseUser && !viewer)
      return res
        .status(403)
        .json({ message: "An active player account is required." });
    const manager =
      !!viewer &&
      (viewer.role === "SUPER_ADMIN" ||
        String(viewer._id) === String(t.organizer));
    const approved = await Application.countDocuments({
      tournament: t._id,
      status: "APPROVED",
    });
    const closesAt = Math.min(
      Date.parse(t.startDate + "T" + t.startTime + ":00+05:30"),
      Date.parse(t.registrationDeadline + "T23:59:59.999+05:30"),
    );
    res.locals.ctx = { t, viewer, manager, approved, closesAt };
    next();
  } catch {
    return res.status(500).json({ message: "Unable to load tournament." });
  }
}
function optionalLogin(req, res, next) {
  if (!req.headers.authorization) return next();
  return protect(req, res, next);
}
function buildDraw(format, teams) {
  const games = [];
  const game = (round, a, b) => {
    games.push({ round, a, b });
    return "Winner M" + games.length;
  };
  const n = teams.length;
  if (n < 2) throw Error("Need two teams");
  if (format === "KNOCKOUT") {
    let size = 2 ** Math.ceil(Math.log2(n)),
      pairs = n - size / 2;
    const label = (k) =>
      k === 2
        ? "Final"
        : k === 4
          ? "Semi-final"
          : k === 8
            ? "Quarter-final"
            : "Round of " + k;
    let pool = [];
    for (let i = 0; i < pairs; i++)
      pool.push(game(label(size), teams[2 * i], teams[2 * i + 1]));
    pool.push(...teams.slice(2 * pairs));
    while (pool.length > 1) {
      const next = [];
      for (let i = 0; i < pool.length; i += 2)
        next.push(game(label(pool.length), pool[i], pool[i + 1]));
      pool = next;
    }
  } else {
    const ring = [...teams];
    if (n % 2) ring.push(null);
    for (let i = 1; i < ring.length; i++) {
      for (let j = 0; j < ring.length / 2; j++) {
        const a = ring[j],
          b = ring[ring.length - 1 - j];
        if (a && b) game("League " + i, a, b);
      }
      ring.splice(1, 0, ring.pop());
    }
    if (format === "LEAGUE_KNOCKOUT") {
      if (n >= 4)
        game(
          "Final",
          game("Semi-final", "Rank 1", "Rank 4"),
          game("Semi-final", "Rank 2", "Rank 3"),
        );
      else game("Final", "Rank 1", "Rank 2");
    }
  }
  return games;
}
router.get("/fixtures/upcoming", async (req, res) => {
  try {
    channel(req);
    res.set("Cache-Control", "no-store");
    const list = await Tournament.collection
      .aggregate([
        {
          $match: {
            status: { $in: ["CLOSED", "OPEN", "LIVE"] },
            "fixtures69.at": { $type: "number" },
          },
        },
        { $unwind: "$fixtures69" },
        {
          $match: {
            "fixtures69.removed": { $ne: true },
            "fixtures69.status": { $exists: false },
            "fixtures69.at": { $type: "number" },
          },
        },
        { $sort: { "fixtures69.at": 1 } },
        { $limit: 60 },
        { $project: { tournamentName: 1, overs: 1, game: "$fixtures69" } },
      ])
      .toArray();
    res.json(list);
  } catch {
    res.status(500).json({ message: "Cannot load matches." });
  }
});
async function publicTeams(t) {
  const rows = await Application.find({ tournament: t._id, status: "APPROVED" })
    .sort({ _id: 1 })
    .select("teamName")
    .lean();
  return rows.map((x) => ({ id: String(x._id), name: x.teamName }));
}
router.get("/:id/fixtures", tournamentContext, async (req, res) => {
  try {
    const { t } = res.locals.ctx;
    const record = await Tournament.collection.findOne(
      { _id: t._id },
      { projection: { fixtures69: 1, applicationRevision: 1 } },
    );
    res.json({
      revision: record?.applicationRevision || 0,
      teams: await publicTeams(t),
      games: record?.fixtures69 || [],
    });
  } catch {
    res.status(500).json({ message: "Cannot load draw." });
  }
});
router.post(
  "/:id/fixtures",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    try {
      const { t, manager, approved, closesAt } = res.locals.ctx;
      const fail = (message) => res.status(400).json({ message });
      if (!manager)
        return res.status(403).json({ message: "Organizer access required." });
      const teams = await publicTeams(t),
        n = teams.length;
      if (n < 2 || approved !== n)
        return fail("Refresh and check approved teams.");
      if (t.format !== "KNOCKOUT" && n > 32)
        return fail("League scheduling supports up to 32 teams.");
      const { order, slots, publish } = req.body || {};
      let ids = teams.map((x) => x.id);
      if (order === "random" && publish === false) {
        for (let i = n - 1; i > 0; i--) {
          const j = require("node:crypto").randomInt(i + 1);
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      } else {
        if (
          !Array.isArray(order) ||
          order.length !== n ||
          new Set(order).size !== n ||
          !order.every((x) => ids.includes(x))
        )
          return fail(
            "Select each approved team once. Refresh if the list changed.",
          );
        ids = order;
      }
      const names = ids.map((id) => teams.find((x) => x.id === id).name);
      const games = buildDraw(t.format, names);
      if (publish === false) return res.json({ order: ids, games });
      if (
        publish !== true ||
        !Array.isArray(slots) ||
        slots.length !== games.length
      )
        return fail("Check schedule length.");
      const start = Date.parse(t.startDate + "T" + t.startTime + ":00+05:30"),
        end = Date.parse(t.endDate + "T23:59:59+05:30");
      if (n < t.totalTeams && t.status === "OPEN" && !(Date.now() >= closesAt))
        return fail("Wait for registration to close or fill all slots.");
      let last = Date.now();
      for (const [i, g] of games.entries()) {
        const { date, time, ground } = slots[i] || {};
        const at = Date.parse(date + "T" + time + ":00+05:30");
        if (
          typeof date !== "string" ||
          typeof time !== "string" ||
          !/^\d{4}-\d\d-\d\d$/.test(date) ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
          !(at >= start && at <= end && at > last) ||
          new Date(at + 19800000).toISOString().slice(0, 10) !== date
        )
          return fail(
            "M" +
              (i + 1) +
              ": use a future date and time within the tournament, after the previous match.",
          );
        if (
          typeof ground !== "string" ||
          ground.trim().length < 2 ||
          ground.length > 120
        )
          return fail("Check ground for M" + (i + 1));
        Object.assign(g, {
          number: i + 1,
          date,
          time,
          ground: ground.trim(),
          at,
        });
        last = at;
      }
      const result = await Tournament.collection.updateOne(
        {
          _id: t._id,
          organizer: t.organizer,
          status: { $in: ["OPEN", "CLOSED"] },
          fixtures69: { $exists: false },
          applicationRevision: t.applicationRevision ?? { $exists: false },
        },
        {
          $inc: { applicationRevision: 1 },
          $set: {
            fixtures69: games,
            fixtureSeeds: ids,
            preDrawStatus: t.status,
            status: "CLOSED",
            updatedAt: new Date(),
          },
        },
      );
      if (!result.modifiedCount)
        return res.status(409).json({
          message: "Schedule or approvals changed. Refresh the tournament.",
        });
      await inbox.safe(() =>
        inbox.tournament(t, "Schedule published", "schedule"),
      );
      res.json({ games });
    } catch {
      res
        .status(500)
        .json({ message: "Could not prepare schedule. Refresh to check." });
    }
  },
);
router.get("/:id", optionalLogin, tournamentContext, async (req, res) => {
  try {
    const { t, viewer, manager, approved, closesAt } = res.locals.ctx;
    const { organizer, applicationRevision, ...tournament } = t;
    const mine =
      viewer && !manager
        ? await Application.findOne({
            tournament: t._id,
            applicant: viewer._id,
          })
            .select(
              "teamName status phone players captain updatedAt savedCode savedIds",
            )
            .lean()
        : null;
    const applications = manager
      ? await Application.find({ tournament: t._id })
          .sort({ createdAt: -1 })
          .select(
            "teamName captain phone village district state players status",
          )
          .lean()
      : [];
    res.json({
      tournament,
      isHost: !!viewer && String(viewer._id) === String(organizer),
      revision: applicationRevision || 0,
      drawPublished: !!(await Tournament.collection.findOne(
        { _id: t._id, fixtures69: { $exists: true } },
        { projection: { _id: 1 } },
      )),
      manager,
      approved,
      closesAt,
      serverTime: Date.now(),
      mine,
      applications,
    });
  } catch {
    return res.status(500).json({ message: "Could not read applications." });
  }
});
router.post(
  "/:id/applications",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    try {
      const { t, viewer, manager, approved, closesAt } = res.locals.ctx;
      if (manager)
        return res
          .status(403)
          .json({ message: "Organizers cannot enter their own event." });
      if (
        t.status !== "OPEN" ||
        !(Date.now() < closesAt) ||
        approved >= t.totalTeams
      )
        return res
          .status(409)
          .json({ message: "Registration closed or full." });
      const parsed = registration.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({
          message: "Check team name, phone, player details and consent.",
        });
      const { teamName, phone, players } = parsed.data;
      if (players.length !== t.squadSize)
        return res.status(400).json({
          message:
            "Enter exactly " + t.squadSize + " players, including the captain.",
        });
      const villageEvent = t.eligibility !== "OPEN";
      if (villageEvent && parsed.data.matchDayProofConfirmed !== true)
        return res.status(400).json({
          message:
            "Confirm that every player will bring village address proof on match day.",
        });
      const first = players[0];
      if (
        t.eligibility === "VILLAGE_WISE" &&
        players.some((p) =>
          ["state", "district", "village"].some(
            (k) => normalizeName(p[k]) !== normalizeName(first[k]),
          ),
        )
      )
        return res.status(400).json({
          message:
            "All players must belong to the same village, district and state.",
        });
      if (
        t.eligibility === "SELECTED_VILLAGES" &&
        players.some(
          (p) =>
            !t.selectedVillages.some(
              (v) => normalizeName(v) === normalizeName(p.village),
            ),
        )
      )
        return res
          .status(400)
          .json({ message: "Each player must belong to an eligible village." });
      await Application.init();
      const application = await mongoose.connection.transaction(
        async (session) => {
          const locked = await Tournament.collection.updateOne(
            {
              _id: t._id,
              status: "OPEN",
              fixtures69: { $exists: false },
              applicationRevision: t.applicationRevision ?? { $in: [null, 0] },
            },
            { $inc: { applicationRevision: 1 } },
            { session },
          );
          if (!locked.matchedCount || Date.now() >= closesAt)
            deny("Tournament changed. Refresh before registering.");
          const linked = await validateSquad(
            t,
            viewer,
            parsed.data,
            session,
            false,
          );
          const [created] = await Application.create(
            [
              {
                ...linked,
                ...(villageEvent ? { matchDayProofConfirmed: true } : {}),
                tournament: t._id,
                applicant: viewer._id,
                teamName,
                phone,
                players,
                captain: first.name,
                village: first.village,
                district: first.district,
                state: first.state,
              },
            ],
            { session },
          );
          return created;
        },
      );
      await inbox.safe(() =>
        inbox.send(
          [t.organizer],
          "New registration",
          application.teamName + " · " + t.tournamentName,
          "registration",
          t._id,
        ),
      );
      return res
        .status(201)
        .json({ teamName: application.teamName, status: application.status });
    } catch (err) {
      if (err.entryStatus)
        return res.status(err.entryStatus).json({ message: err.message });
      return res.status(err.code === 11000 ? 409 : 500).json({
        message:
          err.code === 11000
            ? "You already applied. Refresh the tournament."
            : "Could not confirm submission. Refresh before retrying.",
      });
    }
  },
);

router.post(
  "/:id/applications/:entryId/decision",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    const { manager, t, viewer } = res.locals.ctx;
    if (!manager)
      return res.status(403).json({ message: "Organizer access required." });
    const status = req.body?.status;
    if (
      !["APPROVED", "REJECTED"].includes(status) ||
      !/^[a-f0-9]{24}$/i.test(req.params.entryId)
    )
      return res
        .status(400)
        .json({ message: "Invalid decision or application." });
    function conflict(message) {
      throw Object.assign(new Error(message), { decisionConflict: true });
    }
    try {
      await mongoose.connection.transaction(async (session) => {
        // Writing the same tournament first serializes competing approvals on Atlas.
        const lock = await Tournament.collection.updateOne(
          {
            _id: t._id,
            organizer: t.organizer,
            applicationRevision:
              req.body.revision === 0
                ? { $in: [null, 0] }
                : Number.isSafeInteger(req.body.revision)
                  ? req.body.revision
                  : -1,
            status: { $in: ["OPEN", "CLOSED"] },
          },
          { $inc: { applicationRevision: 1 } },
          { session },
        );
        if (!lock.matchedCount)
          conflict("Refresh applications before reviewing the latest details.");
        const current = await Tournament.findById(t._id)
          .session(session)
          .lean();
        const start = Date.parse(
          current.startDate + "T" + current.startTime + ":00+05:30",
        );
        if (!(start > Date.now())) conflict("Tournament has started.");
        if (status === "APPROVED") {
          if (
            await Tournament.collection.findOne(
              { _id: t._id, fixtures69: { $exists: true } },
              { session, projection: { _id: 1 } },
            )
          )
            conflict("Draw already published.");
          const count = await Application.countDocuments({
            tournament: t._id,
            status: "APPROVED",
          }).session(session);
          if (!(count < current.totalTeams)) conflict("No slots left.");
        }
        const result = await Application.updateOne(
          { _id: req.params.entryId, tournament: t._id, status: "PENDING" },
          { $set: { status, reviewedBy: viewer._id, reviewedAt: new Date() } },
          { session },
        );
        if (!result.modifiedCount)
          conflict("Application unavailable or already reviewed.");
      });
      await inbox.safe(() =>
        inbox.tournament(
          t,
          status === "APPROVED" ? "Team approved" : "Team rejected",
          "decision",
          { entry: req.params.entryId },
        ),
      );
      return res.json({ status });
    } catch (e) {
      if (e.decisionConflict)
        return res.status(409).json({ message: e.message });
      return res
        .status(500)
        .json({ message: "Refresh applications to check the decision." });
    }
  },
);
router.post(
  "/:id/manage",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    const { manager, t } = res.locals.ctx;
    if (!manager)
      return res.status(403).json({ message: "Organizer access required." });
    const { action, revision, number, entryId, confirm } = req.body || {};
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      ![
        "editMatch",
        "deleteMatch",
        "resetDraw",
        "setCapacity",
        "rejectTeam",
      ].includes(action)
    )
      return res.status(400).json({ message: "Invalid request." });
    if (
      ["deleteMatch", "rejectTeam", "resetDraw"].includes(action) &&
      confirm !== true
    )
      return res.status(400).json({ message: "Confirm this action first." });
    const stop = (message) => {
      throw Object.assign(new Error(message), { expected: true });
    };
    try {
      await mongoose.connection.transaction(async (session) => {
        const filter = {
          _id: t._id,
          organizer: t.organizer,
          status: { $in: ["OPEN", "CLOSED"] },
          applicationRevision: revision || { $in: [null, 0] },
        };
        const locked = await Tournament.collection.updateOne(
          filter,
          { $inc: { applicationRevision: 1 }, $set: { updatedAt: new Date() } },
          { session },
        );
        if (!locked.matchedCount)
          stop("Tournament changed or locked. Refresh and try again.");
        const row = await Tournament.collection.findOne(
          { _id: t._id },
          { session },
        );
        const games = row.fixtures69 || [],
          start = Date.parse(row.startDate + "T" + row.startTime + ":00+05:30"),
          now = Date.now();
        const save = (update) =>
          Tournament.collection.updateOne({ _id: t._id }, update, { session });
        if (action === "editMatch" || action === "deleteMatch") {
          const i = games.findIndex((g) => g.number === number),
            g = games[i];
          if (
            !g ||
            (!g.removed && g.at <= now) ||
            g.result ||
            g.status === "LIVE"
          )
            stop("Match has started or is unavailable.");
          if (action === "deleteMatch") {
            if (g.removed) stop("Already deleted.");
            g.removed = true;
          } else {
            const { date, time, ground } = req.body;
            if (
              typeof date !== "string" ||
              typeof time !== "string" ||
              !/^\d{4}-\d\d-\d\d$/.test(date) ||
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
              typeof ground !== "string" ||
              ground.trim().length < 2 ||
              ground.length > 150
            )
              stop("Check date, time and ground.");
            const at = Date.parse(date + "T" + time + ":00+05:30");
            if (
              !(
                at > now &&
                at >= start &&
                at <= Date.parse(row.endDate + "T23:59:59+05:30")
              ) ||
              new Date(at + 19800000).toISOString().slice(0, 10) !== date
            )
              stop("Choose a future time within the tournament.");
            if (
              games.some(
                (other, j) =>
                  !other.removed &&
                  ((j < i && other.at >= at) || (j > i && other.at <= at)),
              )
            )
              stop("Keep matches in time order.");
            Object.assign(g, {
              date,
              time,
              ground: ground.trim(),
              at,
              removed: false,
            });
          }
          await save({ $set: { fixtures69: games } });
          return;
        }
        if (!(start > now))
          stop("Teams and draw are locked after the tournament starts.");
        if (action === "resetDraw") {
          if (!games.length) stop("No published draw.");
          await save({
            $unset: {
              fixtures69: 1,
              fixtureSeeds: 1,
              preDrawStatus: 1,
              score73: 1,
              order76: 1,
            },
            $set: {
              status: row.preDrawStatus === "CLOSED" ? "CLOSED" : "OPEN",
            },
          });
          return;
        }

        if (games.length) stop("Unpublish the draw under Fixtures first.");
        if (action === "setCapacity") {
          const n = req.body.totalTeams;
          if (
            !Number.isSafeInteger(n) ||
            n < 2 ||
            n > (row.format === "KNOCKOUT" ? 256 : 32)
          )
            stop("Invalid team limit.");
          const count = await Application.countDocuments({
            tournament: t._id,
            status: "APPROVED",
          }).session(session);
          if (n < count)
            stop(count + " teams approved. Reject " + (count - n) + " first.");
          await save({ $set: { totalTeams: n } });
          return;
        }
        if (
          action !== "rejectTeam" ||
          typeof entryId !== "string" ||
          !/^[a-f0-9]{24}$/i.test(entryId)
        )
          stop("Invalid application.");
        const r = await Application.updateOne(
          { _id: entryId, tournament: t._id, status: "APPROVED" },
          {
            $set: {
              status: "REJECTED",
              reviewedBy: res.locals.ctx.viewer._id,
              reviewedAt: new Date(),
            },
          },
          { session },
        );
        if (!r.modifiedCount) stop("Approved team not found.");
      });
      if (action === "rejectTeam")
        await inbox.safe(() =>
          inbox.tournament(t, "Team removed", "decision", { entry: entryId }),
        );
      if (["resetDraw", "editMatch", "deleteMatch"].includes(action))
        await inbox.safe(() =>
          inbox.tournament(
            t,
            action === "resetDraw" ? "Schedule withdrawn" : "Schedule changed",
            "schedule",
            { text: number ? "Match " + number : "" },
          ),
        );
      req.socket.server?.batball73?.emit("score", String(t._id));
      res.json({ ok: true });
    } catch (e) {
      res.status(e.expected ? 409 : 500).json({
        message: e.expected ? e.message : "Update failed. Refresh to check.",
      });
    }
  },
);

router.post(
  "/:id/my-team",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  async (req, res) => {
    const { t, viewer, manager } = res.locals.ctx;
    if (manager || !viewer)
      return res
        .status(403)
        .json({ message: "Only the applicant can edit their entry." });
    const { version, ...payload } = req.body || {};
    if (typeof version !== "string" || !Number.isFinite(Date.parse(version)))
      return res.status(400).json({ message: "Refresh your application." });
    try {
      const parsed = registration.safeParse(payload);
      if (!parsed.success)
        return res.status(400).json({
          message: "Check team name, phone, player details and consent.",
        });
      const { teamName, phone, players } = parsed.data;
      if (players.length !== t.squadSize)
        return res.status(400).json({
          message:
            "Enter exactly " + t.squadSize + " players, including the captain.",
        });
      const villageEvent = t.eligibility !== "OPEN";
      if (villageEvent && parsed.data.matchDayProofConfirmed !== true)
        return res.status(400).json({
          message:
            "Confirm that every player will bring village address proof on match day.",
        });
      const first = players[0];
      if (
        t.eligibility === "VILLAGE_WISE" &&
        players.some((p) =>
          ["state", "district", "village"].some(
            (k) => normalizeName(p[k]) !== normalizeName(first[k]),
          ),
        )
      )
        return res.status(400).json({
          message:
            "All players must belong to the same village, district and state.",
        });
      if (
        t.eligibility === "SELECTED_VILLAGES" &&
        players.some(
          (p) =>
            !t.selectedVillages.some(
              (v) => normalizeName(v) === normalizeName(p.village),
            ),
        )
      )
        return res
          .status(400)
          .json({ message: "Each player must belong to an eligible village." });

      const ok = await mongoose.connection.transaction(async (session) => {
        const locked = await Tournament.collection.updateOne(
          {
            _id: t._id,
            status: { $in: ["OPEN", "CLOSED"] },
            fixtures69: { $exists: false },
          },
          { $inc: { applicationRevision: 1 } },
          { session },
        );
        if (
          !locked.matchedCount ||
          !(
            Date.now() <
            Date.parse(t.startDate + "T" + t.startTime + ":00+05:30")
          )
        )
          throw Error("locked");
        const latest = await Tournament.findById(t._id).session(session).lean();
        if (
          latest.squadSize !== t.squadSize ||
          latest.eligibility !== t.eligibility ||
          JSON.stringify(latest.selectedVillages) !==
            JSON.stringify(t.selectedVillages) ||
          Date.now() >=
            Date.parse(latest.startDate + "T" + latest.startTime + ":00+05:30")
        )
          deny("Rules changed. Refresh.");
        const linked = await validateSquad(
          t,
          viewer,
          parsed.data,
          session,
          true,
        );
        const changed = await Application.updateOne(
          {
            tournament: t._id,
            applicant: viewer._id,
            status: { $in: ["PENDING", "APPROVED"] },
            updatedAt: new Date(version),
          },
          {
            $set: {
              ...linked,
              teamName,
              phone,
              players,
              captain: first.name,
              village: first.village,
              district: first.district,
              state: first.state,
              status: "PENDING",
              ...(villageEvent ? { matchDayProofConfirmed: true } : {}),
            },
            $unset: { reviewedAt: 1, reviewedBy: 1 },
          },
          { session, runValidators: true },
        );
        if (!changed.matchedCount) throw Error("stale");
        return true;
      });
      await inbox.safe(() =>
        inbox.send(
          [t.organizer],
          "Registration updated",
          t.tournamentName,
          "registration",
          t._id,
        ),
      );
      return res.json({ status: "PENDING" });
    } catch (e) {
      if (e.entryStatus)
        return res.status(e.entryStatus).json({ message: e.message });
      return res.status(409).json({
        message:
          "Application changed or locked. Reopen tournament details and check your status.",
      });
    }
  },
);
const editKeys = Object.keys(input.shape).filter((k) => k !== "acceptedTerms");
const ownerOnly = [
  protect,
  requireVerifiedEmail,
  tournamentContext,
  (req, res, next) => {
    const { t, viewer } = res.locals.ctx;
    res.set("Cache-Control", "private, no-store");
    if (!viewer || String(viewer._id) !== String(t.organizer))
      return res
        .status(403)
        .json({ message: "Only the tournament host can do this." });
    next();
  },
];
const snapshot = (t) => ({
  _id: t._id,
  organizer: t.organizer,
  status: t.status,
  applicationRevision: t.applicationRevision ?? { $exists: false },
});
router.get("/:id/settings", ...ownerOnly, async (req, res) => {
  try {
    const { t } = res.locals.ctx;
    const row = await Tournament.collection.findOne(snapshot(t));
    if (!row)
      return res.status(409).json({ message: "Refresh tournament details." });
    const details = Object.fromEntries(editKeys.map((k) => [k, row[k] ?? ""]));
    res.json({
      details,
      banner: row.bannerUri || "",
      revision: row.applicationRevision || 0,
      draw: !!row.fixtures69?.length,
    });
  } catch {
    res.status(500).json({ message: "Cannot load settings." });
  }
});
router.post("/:id/cancel", ...ownerOnly, async (req, res) => {
  const { t } = res.locals.ctx;
  if (
    req.body?.confirm !== true ||
    req.body?.name !== t.tournamentName ||
    req.body?.revision !== (t.applicationRevision || 0)
  )
    return res
      .status(409)
      .json({ message: "Check the tournament name or refresh details." });
  if (t.status === "COMPLETED")
    return res
      .status(409)
      .json({ message: "Completed tournament records are locked." });
  try {
    const r = await Tournament.collection.updateOne(snapshot(t), {
      $set: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        updatedAt: new Date(),
      },
      $inc: { applicationRevision: 1 },
    });
    if (!r.modifiedCount)
      return res
        .status(409)
        .json({ message: "Tournament changed. Refresh details." });
    await inbox.safe(() =>
      inbox.tournament(t, "Tournament cancelled", "cancel", { cancel: true }),
    );
    req.socket.server?.batball73?.emit("score", String(t._id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Could not cancel. Refresh to check." });
  }
});
router.post("/:id/settings", ...ownerOnly, async (req, res) => {
  const { t, approved } = res.locals.ctx;
  const fail = (message, code = 400) => res.status(code).json({ message });
  try {
    if (!["OPEN", "CLOSED"].includes(t.status))
      return fail("Live or completed tournament details are locked.", 409);
    try {
      await new Promise((ok, bad) =>
        upload(req, res, (e) => (e ? bad(e) : ok())),
      );
    } catch {
      return fail("Upload one image up to 5 MB.");
    }
    let payload;
    try {
      payload = JSON.parse(req.body.details);
    } catch {
      return fail("Invalid details.");
    }
    if (payload?.revision !== (t.applicationRevision || 0))
      return fail("Tournament changed. Reopen settings.", 409);
    const parsed = input.safeParse({ ...payload.details, acceptedTerms: true });
    if (!parsed.success)
      return fail(
        "Check " +
          (parsed.error.issues[0]?.path.join(".") || "form values") +
          ".",
      );
    const data = parsed.data,
      row = await Tournament.collection.findOne(snapshot(t));
    if (!row) return fail("Refresh tournament details.", 409);
    const changed = (k) => JSON.stringify(row[k]) !== JSON.stringify(data[k]);
    if (data.totalTeams < approved)
      return fail(
        "Already approved " + approved + " teams. Reject extras first.",
      );
    if (data.totalTeams > (data.format === "KNOCKOUT" ? 256 : 32))
      return fail("Maximum 256 knockout teams or 32 league teams.");
    if (
      (changed("startDate") || changed("startTime")) &&
      !(
        Date.parse(data.startDate + "T" + data.startTime + ":00+05:30") >
        Date.now()
      )
    )
      return fail("Choose a future start time in IST.");
    if (
      row.fixtures69?.length &&
      [
        "startDate",
        "startTime",
        "endDate",
        "totalTeams",
        "format",
        "groundName",
        "overs",
        "registrationDeadline",
      ].some(changed)
    )
      return fail(
        "Unpublish the draw in Fixtures before changing schedule, ground or format.",
        409,
      );
    if (["squadSize", "eligibility", "selectedVillages"].some(changed)) {
      const active = await Application.find({
        tournament: t._id,
        status: { $in: ["APPROVED", "PENDING"] },
      })
        .select("players")
        .lean();
      for (const a of active) {
        const p = a.players;
        if (
          p.length !== data.squadSize ||
          (data.eligibility === "VILLAGE_WISE" &&
            p.some((x) =>
              ["village", "district", "state"].some(
                (k) => normalizeName(x[k]) !== normalizeName(p[0][k]),
              ),
            )) ||
          (data.eligibility === "SELECTED_VILLAGES" &&
            p.some(
              (x) =>
                !data.selectedVillages.some(
                  (v) => normalizeName(v) === normalizeName(x.village),
                ),
            ))
        )
          return fail(
            "Existing teams do not meet these squad or village rules. Resolve their applications first.",
            409,
          );
      }
    }
    const candidate = new Tournament({
      ...data,
      organizer: t.organizer,
      status: t.status,
    });
    await candidate.validate();
    const update = Object.fromEntries(editKeys.map((k) => [k, data[k]]));
    if (req.file) {
      let buf;
      try {
        const image = sharp(req.file.buffer, { limitInputPixels: 40000000 });
        if (!["jpeg", "png", "webp"].includes((await image.metadata()).format))
          return fail("Choose a JPG, PNG or WebP image.");
        buf = await image
          .rotate()
          .resize({ width: 1600, withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();
      } catch {
        return fail("Cannot read image.");
      }
      update.bannerUri = await uploadBanner(buf, crypto.randomUUID());
    } else if (payload.removeBanner === true) update.bannerUri = null;
    const result = await Tournament.collection.updateOne(snapshot(t), {
      $set: { ...update, updatedAt: new Date() },
      $inc: { applicationRevision: 1 },
    });
    if (!result.modifiedCount)
      return fail("Tournament changed. Refresh and try again.", 409);
    res.json({ ok: true });
  } catch (e) {
    if (e.name === "ValidationError") {
      const key = Object.keys(e.errors)[0];
      return fail(
        "Check " +
          key +
          ". " +
          (e.errors[key]?.kind === "user defined" ? e.errors[key].message : ""),
      );
    }
    return fail("Update failed. Check your connection and banner.", 500);
  }
});

const { check, lineup, replay } = require("./scoring");
const { Server } = require("socket.io");
function channel(req) {
  const server = req.socket.server;
  if (!server.batball73)
    server.batball73 = new Server(server, {
      path: "/batball-live",
      serveClient: false,
      transports: ["websocket"],
      destroyUpgrade: false,
    });
  return server.batball73;
}
const inbox = require("./inbox");
inbox.mount(router, protect, User, channel);
inbox.schedule(Tournament, participants);
router.get("/scores/feed", async (req, res) => {
  try {
    channel(req);
    res.set("Cache-Control", "no-store");
    const results = req.query.results === "1";
    const status = results ? "RESULT" : "LIVE";
    const history = results && req.query.scope === "history";
    const page = history ? Number(req.query.page || 1) : 1;
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000)
      return res.status(400).json({ message: "Invalid history page." });
    const now = Date.now(),
      duration = (req.query.scope === "home" ? 1 : 30) * 86400000;
    // Time windows only change visibility. No writes or TTL on tournament records.
    const rows = await Tournament.collection
      .aggregate([
        {
          $match: {
            status: { $in: ["LIVE", "CLOSED", "COMPLETED"] },
            "fixtures69.status": status,
          },
        },
        { $unwind: "$fixtures69" },
        {
          $match: {
            "fixtures69.status": status,
            "fixtures69.removed": { $ne: true },
          },
        },
        {
          $project: {
            tournamentName: 1,
            overs: 1,
            game: "$fixtures69",
            stamp: {
              $convert: {
                input: {
                  $ifNull: [
                    "$fixtures69.resultPublishedAt",
                    "$fixtures69.changed",
                  ],
                },
                to: "long",
                onError: null,
                onNull: null,
              },
            },
          },
        },
        ...(results && !history
          ? [{ $match: { stamp: { $gt: now - duration, $lte: now } } }]
          : []),
        { $sort: { stamp: -1, _id: 1, "game.number": 1 } },
        { $skip: (page - 1) * 60 },
        { $limit: history ? 61 : 60 },
        {
          $project: {
            tournamentName: 1,
            overs: 1,
            game: 1,
            ...(results && !history
              ? {
                  remainingMs: {
                    $subtract: [{ $add: ["$stamp", duration] }, now],
                  },
                }
              : {}),
          },
        },
      ])
      .toArray();
    if (history)
      return res.json({ rows: rows.slice(0, 60), more: rows.length > 60 });
    res.json(rows);
  } catch {
    res.status(500).json({ message: "Unable to load scores." });
  }
});
function standings(row, draw) {
  const knockout = row.format === "KNOCKOUT";
  const games = row.fixtures69.filter(
    (g) => knockout || g.round.startsWith("League "),
  );
  const stats = new Map(
    row.fixtureSeeds.map((id, index) => [
      id,
      {
        id,
        index,
        played: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        points: 0,
        forRuns: 0,
        forBalls: 0,
        againstRuns: 0,
        againstBalls: 0,
        nrr: null,
        form: [],
        stage: "In contention",
        depth: 0,
      },
    ]),
  );
  let counted = 0,
    missing = false;
  for (const g of games
    .slice()
    .sort((a, b) => (a.changed || 0) - (b.changed || 0))) {
    if (g.removed || g.status !== "RESULT") continue;
    const pair = draw[g.number - 1];
    const ids = [pair.a, pair.b].map((id) =>
      id.startsWith("Winner M")
        ? row.fixtures69[Number(id.slice(8)) - 1]?.winnerId
        : id,
    );
    if (!ids.every((id) => stats.has(id))) throw Error("Missing team");
    counted++;
    const rec = row.score73?.["m" + g.number];
    let frames = g.rates76;
    if (!frames && rec?.setup)
      frames = rateFrames(row, replay(rec.setup, rec.events, row).innings);
    if (!frames || frames.length !== 2) missing = true;
    for (const [j, id] of ids.entries()) {
      const team = stats.get(id);
      const code = !g.winnerId ? "T" : g.winnerId === id ? "W" : "L";
      team.played++;
      team.form.push(code);
      if (code === "W") {
        team.wins++;
        team.points += 2;
      } else if (code === "T") {
        team.ties++;
        team.points++;
      } else team.losses++;
      if (knockout) {
        const depth =
          g.round === "Final"
            ? 100
            : g.round === "Semi-final"
              ? 90
              : g.round === "Quarter-final"
                ? 80
                : 70 - Math.log2(Number(g.round.split(" ").pop()) || 16);
        if (depth >= team.depth) {
          team.depth = depth;
          team.stage =
            g.round === "Final"
              ? code === "W"
                ? "Champion"
                : "Runner-up"
              : code === "W"
                ? "Advanced"
                : "Out · " + g.round;
        }
      }
      for (const f of frames || []) {
        const prefix = f.side === j ? "for" : "against";
        team[prefix + "Runs"] += f.r;
        team[prefix + "Balls"] += f.b;
      }
    }
  }
  const rows = [...stats.values()];
  for (const s of rows) {
    s.form = s.form.slice(-5);
    if (!missing && s.forBalls && s.againstBalls)
      s.nrr =
        (6 * (s.forRuns * s.againstBalls - s.againstRuns * s.forBalls)) /
        (s.forBalls * s.againstBalls);
  }
  const order = (a, b) =>
    b.points - a.points ||
    (b.nrr ?? 0) - (a.nrr ?? 0) ||
    b.wins - a.wins ||
    a.index - b.index;
  rows.sort((a, b) =>
    knockout
      ? Number(b.stage === "Champion") - Number(a.stage === "Champion") ||
        a.losses - b.losses ||
        b.depth - a.depth ||
        order(a, b)
      : order(a, b),
  );
  const complete = games.length > 0 && counted === games.length;
  const cut = row.format === "LEAGUE_KNOCKOUT" ? (rows.length >= 4 ? 4 : 2) : 0;
  // Preserve the original seeds for playoffs already started before this upgrade.
  const legacy =
    cut &&
    !row.order76 &&
    row.fixtures69.some(
      (g) =>
        !g.round.startsWith("League ") && ["LIVE", "RESULT"].includes(g.status),
    );
  const qualified =
    row.order76 ||
    (legacy
      ? rows.slice().sort((a, b) => b.points - a.points || a.index - b.index)
      : rows
    ).map((x) => x.id);
  return {
    rows,
    qualified,
    legacy: !!legacy,
    cut,
    complete,
    knockout,
    counted,
    total: games.length,
    missing,
  };
}
function rateFrames(row, innings) {
  return innings.slice(0, 2).map((i) => {
    const allOut =
      i.w >= i.bat.length - (row.allowLastManBatting ? 0 : 1) ||
      (i.bat.some((b) => b.retired) &&
        i.bat.filter((b) => !b.out && !b.retired).length <
          (row.allowLastManBatting ? 1 : 2));
    return { side: i.side, r: i.r, b: allOut ? row.overs * 6 : i.b };
  });
}
router.get("/:id/standings", tournamentContext, async (req, res) => {
  try {
    const { t } = res.locals.ctx;
    const row = await Tournament.collection.findOne(
      { _id: t._id, status: { $in: ["OPEN", "CLOSED", "LIVE", "COMPLETED"] } },
      {
        projection: {
          format: 1,
          overs: 1,
          allowLastManBatting: 1,
          fixtures69: 1,
          fixtureSeeds: 1,
          score73: 1,
          order76: 1,
        },
      },
    );
    if (!row)
      return res.status(404).json({ message: "Tournament unavailable." });
    const teams = await publicTeams(t);
    const names = new Map(teams.map((x) => [x.id, x.name]));
    const published = !!row.fixtures69?.length;
    if (!published) {
      row.fixtureSeeds = teams.map((x) => x.id);
      row.fixtures69 = [];
    }
    const table = standings(
      row,
      published ? buildDraw(row.format, row.fixtureSeeds) : [],
    );
    const { qualified, ...result } = table;
    res.json({
      ...result,
      published,
      rows: table.rows.map((s) => ({
        ...s,
        name: names.get(s.id) || "Team " + (s.index + 1),
        qualified:
          table.complete && qualified.slice(0, table.cut).includes(s.id),
      })),
    });
  } catch {
    res.status(500).json({ message: "Standings unavailable." });
  }
});
function participants(
  row,
  g,
  seeds = buildDraw(row.format, row.fixtureSeeds),
  table = null,
) {
  const match = seeds[g.number - 1];
  const resolve = (id) => {
    if (id.startsWith("Winner M"))
      return row.fixtures69[Number(id.slice(8)) - 1]?.winnerId;
    if (id.startsWith("Rank ")) {
      table ??= standings(row, seeds);
      return table.complete ? table.qualified[Number(id.slice(5)) - 1] : null;
    }
    return id;
  };
  return [resolve(match.a), resolve(match.b)];
}
// Save per-player figures in the same atomic update that finalizes the game.
// Keep user IDs outside the public fixtures, setup and ball log.
function careerLines(record, game, state) {
  const lines = [];
  if (!record.careerIds) return lines;
  const regular = state.innings.slice(0, 2);
  for (const side of [0, 1]) {
    const bat = regular.find((i) => i.side === side),
      field = regular.find((i) => i.side !== side);
    if (!bat || !field) continue;
    record.careerIds[side].forEach((player, pos) => {
      if (!player) return;
      const a = bat.bat[pos],
        b = field.bowl[pos];
      if (!a || !b) return;
      const batted = !!(
        a.b ||
        a.r ||
        a.out ||
        a.retired ||
        bat.x === pos ||
        bat.y === pos ||
        pos < 2
      );
      lines.push({
        player,
        no: game.number,
        date: game.date,
        at: game.resultPublishedAt,
        opponent: side === 0 ? game.b : game.a,
        outcome:
          state.winner === null
            ? "Tie"
            : state.winner === side
              ? "Won"
              : "Lost",
        batted,
        runs: a.r,
        balls: a.b,
        out: a.out,
        fours: a.fours,
        sixes: a.sixes,
        bowled: b.b,
        conceded: b.r,
        wickets: b.w,
        catches: b.catches,
        runouts: b.runouts,
        stumpings: b.stumpings,
      });
    });
  }
  return lines;
}
const rankPath = "/career/leaderboard";
async function rankingAccount(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  try {
    const uid = req.firebaseUser?.uid;
    if (!uid) return res.sendStatus(401);
    const account = await User.collection.findOne(
      { firebaseUid: uid, accountStatus: "ACTIVE" },
      { projection: { rankingPublic: 1 } },
    );
    if (!account) return res.sendStatus(403);
    res.locals.account = account;
    next();
  } catch {
    return res.sendStatus(500);
  }
}
router.get(rankPath + "/membership", protect, rankingAccount, (req, res) =>
  res.json({ joined: res.locals.account.rankingPublic === true }),
);
router.post(
  rankPath + "/membership",
  protect,
  rankingAccount,
  async (req, res) => {
    const joined = req.body?.joined;
    if (typeof joined !== "boolean") return res.sendStatus(400);
    try {
      const r = await User.collection.updateOne(
        { _id: res.locals.account._id, accountStatus: "ACTIVE" },
        { $set: { rankingPublic: joined } },
      );
      if (!r.matchedCount) return res.sendStatus(403);
      res.json({ joined });
    } catch {
      return res.sendStatus(500);
    }
  },
);
router.get(rankPath, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const filter = {
      "careerLines.0": { $exists: true },
      status: { $ne: "CANCELLED" },
    };
    const events = await Tournament.collection
      .find(filter, {
        projection: {
          tournamentName: 1,
          village: 1,
          district: 1,
          state: 1,
          startDate: 1,
        },
      })
      .sort({ startDate: -1 })
      .toArray();
    const event = events.find((x) => String(x._id) === req.query.event);
    const scope = req.query.scope || "All";
    if (
      !["All", "State", "District", "Village", "Tournament"].includes(scope) ||
      (!event && scope !== "All")
    )
      return res.status(400).json({ message: "Choose a tournament area." });
    if (scope === "Tournament") filter._id = event._id;
    else if (scope !== "All") {
      for (const k of ["state", "district", "village"]) {
        if (!event[k]) return res.sendStatus(400);
        filter[k] = event[k];
        if (k === scope.toLowerCase()) break;
      }
    }
    const sum = {};
    for (const k of [
      "runs",
      "balls",
      "wickets",
      "bowled",
      "conceded",
      "catches",
      "runouts",
      "stumpings",
      "fours",
      "sixes",
    ])
      sum[k] = { $sum: "$careerLines." + k };
    const rows = await Tournament.collection
      .aggregate(
        [
          { $match: filter },
          { $project: { careerLines: 1 } },
          { $unwind: "$careerLines" },
          {
            $group: {
              _id: "$careerLines.player",
              matches: { $sum: 1 },
              wins: {
                $sum: {
                  $cond: [{ $eq: ["$careerLines.outcome", "Won"] }, 1, 0],
                },
              },
              ...sum,
            },
          },
          {
            $set: {
              account: {
                $convert: {
                  input: "$_id",
                  to: "objectId",
                  onError: null,
                  onNull: null,
                },
              },
            },
          },
          {
            $lookup: {
              from: User.collection.collectionName,
              localField: "account",
              foreignField: "_id",
              as: "user",
            },
          },
          { $unwind: "$user" },
          {
            $match: {
              "user.accountStatus": "ACTIVE",
              "user.rankingPublic": true,
            },
          },
          {
            $project: {
              _id: 0,
              name: "$user.name",
              photo: "$user.profileImage",
              matches: 1,
              wins: 1,
              ...Object.fromEntries(Object.keys(sum).map((k) => [k, 1])),
              key: { $toString: "$account" },
            },
          },
        ],
        { allowDiskUse: true },
      )
      .toArray();
    const players = rows.map(({ key, photo, ...p }) => ({
      ...p,
      id: crypto
        .createHash("sha256")
        .update("rank:" + key)
        .digest("hex")
        .slice(0, 24),
      photo:
        typeof photo === "string" && /^https:\/\//i.test(photo) ? photo : "",
      dismissals: p.catches + p.runouts + p.stumpings,
      points: p.runs + 20 * p.wickets,
    }));
    const boards = {};
    for (const key of ["runs", "wickets", "points", "dismissals"]) {
      boards[key] = players
        .filter(
          (p) =>
            p[key] > 0 && (key !== "points" || (p.runs > 0 && p.wickets > 0)),
        )
        .sort(
          (a, b) =>
            b[key] - a[key] ||
            a.matches - b.matches ||
            a.name.localeCompare(b.name) ||
            a.id.localeCompare(b.id),
        )
        .slice(0, 100);
    }
    res.json({ events, boards });
  } catch (e) {
    console.error("Leaderboard", e.name);
    res.sendStatus(500);
  }
});
router.get("/career/me", protect, requireVerifiedEmail, async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const uid = req.firebaseUser?.uid;
    if (!uid) return res.status(401).json({ message: "Please sign in." });
    const player = await User.findOne({
      firebaseUid: uid,
      accountStatus: "ACTIVE",
    })
      .select("_id")
      .lean();
    if (!player)
      return res.status(403).json({ message: "Active profile required." });
    const id = String(player._id);
    const rows = await Tournament.collection
      .aggregate([
        { $match: { "careerLines.player": id } },
        {
          $project: {
            tournamentName: 1,
            stats: {
              $filter: {
                input: "$careerLines",
                as: "entry",
                cond: { $eq: ["$$entry.player", id] },
              },
            },
          },
        },
        { $unwind: "$stats" },
        { $sort: { "stats.at": -1, _id: 1, "stats.no": -1 } },
        { $project: { "stats.player": 0 } },
      ])
      .toArray();
    res.json({
      matches: rows.map((r) => ({
        ...r.stats,
        cup: String(r._id),
        title: r.tournamentName,
      })),
    });
  } catch (err) {
    console.error("Career read", err.name, err.code);
    res.status(500).json({ message: "Unable to load career stats." });
  }
});

async function scoreHandler(req, res) {
  try {
    const io = channel(req),
      { t, viewer } = res.locals.ctx;
    const row = await Tournament.collection.findOne({
      _id: t._id,
      status: { $in: ["CLOSED", "LIVE", "COMPLETED"] },
    });
    const n = Number(req.params.no),
      g = row?.fixtures69?.find((x) => x.number === n && !x.removed);
    check(g, "Match unavailable.");
    const uid = String(viewer?._id),
      host = !!viewer && uid === String(row.organizer);
    const key = "score73.m" + n,
      record = row.score73?.["m" + n] || { events: [] };
    const can = host || (!!viewer && record.scorer === uid);
    const ids = participants(row, g);
    const roster =
      ids.every(Boolean) && can && !record.setup
        ? await Application.find({
            tournament: t._id,
            status: "APPROVED",
            _id: { $in: ids },
          })
            .select("players.name savedIds")
            .lean()
        : [];
    const names = ids.map(
      (id) =>
        roster.find((x) => String(x._id) === id)?.players.map((p) => p.name) ||
        [],
    );
    const version = row.applicationRevision || 0;
    if (req.method === "GET")
      return res.json({
        host,
        can,
        version,
        ready: ids.every(Boolean),
        game: g,
        overs: row.overs,
        size: row.playingPlayers,
        superAllowed: !!row.allowSuperOver,
        max: row.maxOversPerBowler,
        rosters: can ? names : [],
        scorer: host ? record.label : undefined,
        setup: record.setup,
        score: record.setup ? replay(record.setup, record.events, row) : null,
      });
    if (!can)
      return res
        .status(403)
        .json({ message: "Only the organizer or appointed scorer can score." });
    const body = req.body || {};
    check(body.version === version, "Score changed. Check the latest ball.");
    check(
      g.status !== "RESULT" && row.status !== "COMPLETED",
      "Result is final.",
    );
    const action = body.action;
    let status = row.status;
    let career = [];
    if (action === "assign") {
      if (!host) return res.status(403).json({ message: "Organizer only." });
      check(typeof body.cricketId === "string", "Enter a Cricket ID.");
      const code = body.cricketId.trim().toUpperCase();
      if (code) {
        const player = await User.findOne({
          cricketId: code,
          accountStatus: "ACTIVE",
          isEmailVerified: true,
        })
          .select("_id name")
          .lean();
        check(
          player && String(player._id) !== uid,
          "Choose another active, verified player.",
        );
        record.scorer = String(player._id);
        record.label = player.name + " · " + code;
      } else {
        delete record.scorer;
        delete record.label;
      }
    } else {
      check(ids.every(Boolean), "Waiting for previous matches.");
      if (action === "start") {
        check(
          !record.setup && names.every((a) => a.length >= row.playingPlayers),
          "Check the playing sides.",
        );
        record.setup = lineup(body, names, row.playingPlayers);
        record.careerIds = ids.map((id, side) => {
          const entry = roster.find((x) => String(x._id) === String(id));
          return body.teams[side].ids.map((k) => entry?.savedIds?.[k] || null);
        });
        g.status = "LIVE";
        status = "LIVE";
      } else {
        check(record.setup && g.status === "LIVE", "Start match first.");
        if (action === "undo") {
          check(record.events.length, "No event to undo.");
          record.events.pop();
        } else if (action === "dismiss") {
          const { kind, out, next, fielder, runs, incomingFaces } = body;
          check(
            typeof kind === "string" &&
              [out, next, fielder, runs].every(Number.isInteger) &&
              typeof incomingFaces === "boolean",
            "Invalid wicket entry.",
          );
          record.events.push({ kind, out, next, fielder, runs, incomingFaces });
        } else if (action === "ball") {
          check(
            typeof body.ball === "string" || Number.isInteger(body.ball),
            "Invalid ball.",
          );
          record.events.push(body.ball);
        } else check(action === "finish", "Unknown operation.");
      }
      const state = replay(record.setup, record.events, row);
      g.score = state.innings
        .map(
          (i) =>
            [g.a, g.b][i.side] +
            " " +
            i.r +
            "/" +
            i.w +
            " (" +
            Math.floor(i.b / 6) +
            "." +
            (i.b % 6) +
            ")",
        )
        .join("  •  ");
      g.changed = Date.now();
      if (action === "finish") {
        if (
          state.complete &&
          state.winner === null &&
          !row.allowSuperOver &&
          host &&
          !g.round.startsWith("League ") &&
          [0, 1].includes(body.tieWinner)
        )
          state.winner = body.tieWinner;
        check(state.complete, "Finish both innings.");
        check(
          state.winner !== null || g.round.startsWith("League "),
          "Knockout tied. Resolve the tie before publishing.",
        );
        g.status = "RESULT";
        g.resultPublishedAt = g.changed;
        career = careerLines(record, g, state);
        g.winnerId = state.winner === null ? null : ids[state.winner];
        g.result = g.winnerId
          ? [g.a, g.b][state.winner] +
            (state.innings.at(-1).r === state.innings.at(-2).r
              ? " won by organizer tie-break"
              : " won")
          : "Match tied";
        g.rates76 = rateFrames(row, state.innings);
        const draw = buildDraw(row.format, row.fixtureSeeds);
        const table =
          row.format === "LEAGUE_KNOCKOUT" ? standings(row, draw) : null;
        if (table?.complete && !row.order76) row.order76 = table.qualified;
        const visible = await publicTeams(t);
        for (const next of row.fixtures69) {
          const pair = participants(row, next, draw, table);
          for (const [j, k] of ["a", "b"].entries())
            if (pair[j])
              next[k] = visible.find((x) => x.id === pair[j])?.name || next[k];
        }
        if (row.fixtures69.every((x) => x.status === "RESULT"))
          status = "COMPLETED";
      }
    }
    const saved = await Tournament.collection.updateOne(snapshot(row), {
      ...(career.length ? { $push: { careerLines: { $each: career } } } : {}),
      $set: {
        [key]: record,
        ...(row.order76 ? { order76: row.order76 } : {}),
        fixtures69: row.fixtures69,
        status,
        updatedAt: new Date(),
      },
      $inc: { applicationRevision: 1 },
    });
    check(saved.modifiedCount, "Score changed. Refresh before retrying.");
    if (action === "start" || action === "finish")
      await inbox.safe(() =>
        inbox.tournament(
          t,
          action === "start" ? "Match is live" : "Result published",
          action === "start" ? "live" : "result",
          {
            ids,
            text: g.a + " vs " + g.b + (g.result ? " · " + g.result : ""),
          },
        ),
      );
    io.emit("score", String(t._id));
    res.json({ ok: true });
  } catch (e) {
    res.status(e.client ? 409 : 500).json({
      message: e.client ? e.message : "Score unavailable. Refresh to check.",
    });
  }
}
router.get("/:id/score/:no", optionalLogin, tournamentContext, scoreHandler);
router.post(
  "/:id/score/:no",
  protect,
  requireVerifiedEmail,
  tournamentContext,
  scoreHandler,
);

module.exports = router;
