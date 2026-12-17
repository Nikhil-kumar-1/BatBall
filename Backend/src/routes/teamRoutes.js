const express = require("express");
const {
  protect,
  requireVerifiedEmail,
} = require("../middlewares/authMiddleware");
const Team = require("../models/Team");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const inbox = require("./inbox");
const router = express.Router();

async function requirePlayer(req, res, next) {
  const uid = req.firebaseUser?.uid;
  if (typeof uid !== "string" || !uid)
    return res
      .status(401)
      .json({ success: false, message: "Please sign in again." });
  try {
    const player = await User.findOne({
      firebaseUid: uid,
      accountStatus: "ACTIVE",
    });
    if (!player)
      return res.status(403).json({
        success: false,
        message: "An active BatBall profile is required.",
      });
    req.player = player;
  } catch (error) {
    console.error("[Teams] User lookup failed", error.name, error.code);
    return res
      .status(500)
      .json({ success: false, message: "Unable to load player profile." });
  }
  return next();
}

// Create Team

router.post(
  "/",
  protect,
  requireVerifiedEmail,
  requirePlayer,
  async (req, res) => {
    try {
      const { teamName, shortName, teamColor, description, location } =
        req.body || {};

      if (
        typeof teamName !== "string" ||
        typeof shortName !== "string" ||
        typeof location?.state !== "string" ||
        typeof location?.district !== "string" ||
        typeof location?.village !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Please fill all required fields.",
        });
      }

      const user = req.player;

      const team = new Team({
        teamName: teamName.trim(),
        shortName: shortName.trim().toUpperCase(),
        teamColor: typeof teamColor === "string" ? teamColor : "#006A60",
        description: typeof description === "string" ? description.trim() : "",
        owner: user._id,
        captain: user._id,
        location: {
          state: location.state.trim(),
          district: location.district.trim(),
          village: location.village.trim(),
          pinCode:
            typeof location.pinCode === "string"
              ? location.pinCode.trim() || undefined
              : undefined,
        },
        players: [
          {
            player: user._id,
            role: user.playingRole || undefined,
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        ],
      });
      await team.validate();

      let uploadedLogo = null;

      if (req.body.logoData) {
        const logoData = req.body.logoData;

        if (
          typeof logoData !== "string" ||
          logoData.length > 1400000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(
            logoData,
          )
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid team logo.",
          });
        }

        uploadedLogo = await cloudinary.uploader.upload(logoData, {
          folder: "batball/teams",
          resource_type: "image",

          allowed_formats: ["jpg", "png", "webp"],

          transformation: [
            {
              width: 500,
              height: 500,
              crop: "fill",
              gravity: "auto",
            },
            {
              quality: "auto",
              fetch_format: "auto",
            },
          ],
        });

        team.teamLogo = uploadedLogo.secure_url;
      }

      try {
        await team.save();
      } catch (error) {
        if (uploadedLogo?.public_id) {
          await cloudinary.uploader
            .destroy(uploadedLogo.public_id)
            .catch(() => {});
        }

        throw error;
      }

      return res.status(201).json({
        success: true,
        message: "Team created successfully.",

        team: {
          _id: team._id,
          teamId: team.teamId,
          teamName: team.teamName,
          shortName: team.shortName,
          teamColor: team.teamColor,
          captainName: user.name,
          totalPlayers: 1,
        },
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: error.keyPattern?.teamId
            ? "Please retry creating your team."
            : "You already have a team with this name.",
        });
      }

      if (error.name === "ValidationError") {
        return res.status(400).json({
          success: false,
          message: "Please check your team details.",
        });
      }

      console.error("Create Team Error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to create team.",
      });
    }
  },
);

// Get My Teams

router.get(
  "/my",
  protect,
  requireVerifiedEmail,
  requirePlayer,
  async (req, res) => {
    try {
      const teams = await Team.find({
        status: "ACTIVE",

        $or: [
          {
            owner: req.player._id,
          },
          {
            players: {
              $elemMatch: {
                player: req.player._id,
                status: "ACTIVE",
              },
            },
          },
        ],
      })
        .populate("captain", "name cricketId profileImage")
        .select(
          "teamId teamName shortName teamLogo teamColor location captain owner players.status isVerified createdAt",
        )
        .sort({ createdAt: -1 })
        .lean();

      const result = teams.map((team) => {
        const { players, ...details } = team;

        return {
          ...details,

          totalPlayers: players.filter((player) => player.status === "ACTIVE")
            .length,

          isOwner: String(team.owner) === String(req.player._id),
        };
      });

      return res.json({
        success: true,
        teams: result,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Unable to load your teams.",
      });
    }
  },
);

const same = (a, b) => String(a) === String(b);
const active = (t, id) =>
  t.players.some((p) => p.status === "ACTIVE" && same(p.player, id));
const manage = (t, id) => same(t.owner, id) || same(t.captain, id);
function ensure(ok, msg = "Permission denied.", status = 403) {
  if (!ok) throw Object.assign(new Error(msg), { teamStatus: status });
}
function field(v) {
  ensure(typeof v === "string" && v.trim(), "Enter a valid value.", 400);
  return v.trim();
}
const card = (t) => ({
  id: t.teamId,
  name: t.teamName,
  logo: t.teamLogo,
  color: t.teamColor,
  short: t.shortName,
  place: [t.location.village, t.location.district, t.location.state]
    .filter(Boolean)
    .join(", "),
  count: t.players.filter((p) => p.status === "ACTIVE").length,
  version: t.__v,
});
const person = (p) => ({
  id: String(p._id),
  name: p.name,
  code: p.cricketId,
  photo: p.profileImage,
  role: p.playingRole,
});
const publicFields = "name cricketId profileImage playingRole accountStatus";
async function findTeam(code) {
  const team = await Team.findOne({
    teamId: field(code).toUpperCase(),
    status: "ACTIVE",
  });
  ensure(team, "Team not found.", 404);
  return team;
}
async function findPlayer(code) {
  const p = await User.findOne({
    cricketId: field(code).toUpperCase(),
    accountStatus: "ACTIVE",
  }).select(publicFields);
  ensure(p, "No active player with that Cricket ID.", 404);
  return p;
}
function route(method, path, fn) {
  router[method](
    path,
    protect,
    requireVerifiedEmail,
    requirePlayer,
    async (req, res) => {
      res.set("Cache-Control", "private, no-store");
      try {
        const data = await fn(req, req.player._id);
        res.json({ success: true, ...data });
      } catch (e) {
        if (e.teamStatus)
          return res.status(e.teamStatus).json({ message: e.message });
        if (e.name === "VersionError" || e.name === "DocumentNotFoundError")
          return res
            .status(409)
            .json({ message: "Team changed. Refresh and try again." });
        if (e.code === 11000)
          return res
            .status(409)
            .json({ message: "You already own a team with this name." });
        if (e.name === "ValidationError")
          return res
            .status(400)
            .json({ message: "Check the team name, short name and location." });
        console.error("Team management", e.name, e.code);
        res.status(500).json({ message: "Unable to update team. Try again." });
      }
    },
  );
}
route("get", "/hub", async (req, id) => {
  const rows = await Team.find({
    status: "ACTIVE",
    $or: [
      { owner: id },
      { players: { $elemMatch: { player: id, status: "ACTIVE" } } },
      { "pending.player": id },
    ],
  }).sort({ updatedAt: -1 });
  const teams = [],
    inbox = [];
  for (const t of rows) {
    if (active(t, id))
      teams.push({
        ...card(t),
        owner: same(t.owner, id),
        manager: manage(t, id),
        waiting: manage(t, id)
          ? t.pending.filter((p) => p.kind === "REQUEST").length
          : 0,
      });
    for (const p of t.pending)
      if (same(p.player, id))
        inbox.push({ ...card(t), ticket: String(p._id), kind: p.kind });
  }
  return { teams, inbox, code: req.player.cricketId };
});
route("get", "/hub/:code", async (req, id) => {
  const t = await findTeam(req.params.code);
  const member = active(t, id),
    manager = manage(t, id);
  const mine = t.pending.find((p) => same(p.player, id));
  ensure(member || mine || t.isPublic, "This team is private.");
  const base = {
    ...card(t),
    description: t.description,
    member,
    manager,
    owner: same(t.owner, id),
    pending: mine?.kind,
  };
  if (!member) return { team: base };
  const roster = t.players
    .filter((p) => p.status === "ACTIVE")
    .map((p) => p.player);
  const tickets = manager ? t.pending : [];
  const people = await User.find({
    _id: { $in: [...roster, ...tickets.map((p) => p.player)] },
  }).select(publicFields);
  const lookup = (k) => {
    const u = people.find((p) => same(p._id, k));
    return u ? person(u) : { id: String(k), name: "Unavailable player" };
  };
  return {
    team: {
      ...base,
      fields: {
        teamName: t.teamName,
        shortName: t.shortName,
        state: t.location.state,
        district: t.location.district,
        village: t.location.village,
        description: t.description || "",
        teamColor: t.teamColor,
      },
      squad: roster.map((k) => ({
        ...lookup(k),
        captain: same(k, t.captain),
        vice: same(k, t.viceCaptain),
        owner: same(k, t.owner),
        me: same(k, id),
      })),
      tickets: tickets.map((p) => ({
        ...lookup(p.player),
        ticket: String(p._id),
        kind: p.kind,
      })),
    },
  };
});
route("get", "/hub/:code/player/:cricket", async (req, id) => {
  const t = await findTeam(req.params.code);
  ensure(manage(t, id));
  return { player: person(await findPlayer(req.params.cricket)) };
});
route("post", "/hub/:code", async (req, id) => {
  const t = await findTeam(req.params.code);
  const { action, version, player, ticket, fields } = req.body || {};
  const owner = same(t.owner, id),
    manager = manage(t, id);
  ensure(version === t.__v, "Team changed. Refresh and try again.", 409);
  let notice;
  if (action === "invite" || action === "request") {
    const invite = action === "invite";
    ensure(invite ? manager : t.isPublic);
    const target = invite ? (await findPlayer(player))._id : id;
    ensure(!active(t, target), "Already in squad.", 409);
    ensure(
      !t.pending.some((p) => same(p.player, target)),
      "An invitation or request already exists.",
      409,
    );
    notice = invite
      ? [[target], "Team invitation"]
      : [[t.owner, t.captain], "New join request"];
    t.pending.push({ kind: invite ? "INVITE" : "REQUEST", player: target });
  } else if (["accept", "decline", "cancel"].includes(action)) {
    const p = t.pending.find((r) => same(r._id, ticket));
    ensure(p, "Already handled. Refresh the team.", 409);
    const recipient = p.kind === "INVITE" ? same(p.player, id) : manager;
    ensure(
      action === "cancel"
        ? p.kind === "INVITE"
          ? manager
          : same(p.player, id)
        : recipient,
    );
    if (action === "accept") {
      const u = await User.findOne({ _id: p.player, accountStatus: "ACTIVE" });
      ensure(u && !active(t, p.player), "Player unavailable.", 409);
      t.players = t.players.filter((r) => !same(r.player, p.player));
      t.players.push({
        player: p.player,
        status: "ACTIVE",
        role: u.playingRole || undefined,
        joinedAt: new Date(),
      });
    }
    if (action !== "cancel")
      notice =
        p.kind === "INVITE"
          ? [
              [t.owner, t.captain],
              action === "accept"
                ? "Invitation accepted"
                : "Invitation declined",
            ]
          : [
              [p.player],
              action === "accept"
                ? "Join request approved"
                : "Join request declined",
            ];
    t.pending.pull(p._id);
  } else if (action === "leave" || action === "remove") {
    const k = action === "leave" ? id : field(player);
    ensure(action === "leave" || manager);
    ensure(
      active(t, k) && !same(k, t.owner),
      "The owner must stay in the team.",
      400,
    );
    ensure(!same(k, t.captain), "Assign another captain first.", 400);
    if (same(k, t.viceCaptain)) t.viceCaptain = null;
    t.players = t.players.filter((r) => !same(r.player, k));
  } else {
    ensure(owner);
    if (action === "captain" || action === "vice") {
      ensure(active(t, player), "Choose a squad member.", 400);
      ensure(
        await User.exists({ _id: player, accountStatus: "ACTIVE" }),
        "Player unavailable.",
        400,
      );
      if (action === "captain") {
        t.captain = player;
        if (same(player, t.viceCaptain)) t.viceCaptain = null;
      } else {
        ensure(
          !same(player, t.captain),
          "Captain cannot also be vice captain.",
          400,
        );
        t.viceCaptain = same(t.viceCaptain, player) ? null : player;
      }
    } else if (action === "edit") {
      t.teamName = field(fields?.teamName);
      t.shortName = field(fields.shortName);
      for (const key of ["state", "district", "village"])
        t.location[key] = field(fields[key]);
      t.description =
        typeof fields.description === "string" ? fields.description.trim() : "";
      t.teamColor = field(fields.teamColor);
      t.isVerified = false;
    } else if (action === "archive") {
      t.status = "ARCHIVED";
      t.pending = [];
    } else ensure(false, "Unknown team action.", 400);
  }
  await t.save();
  if (notice)
    await inbox.safe(() =>
      inbox.send(notice[0], notice[1], t.teamName, "team"),
    );
  return { message: "Team updated." };
});
module.exports = router;
