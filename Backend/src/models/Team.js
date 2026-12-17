const mongoose = require("mongoose");
const crypto = require("node:crypto");
const ref = {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
};
const locationField = {
  type: String,
  required: true,
  trim: true,
  maxlength: 80,
};
const teamSchema = new mongoose.Schema(
  {
    teamId: {
      type: String,
      unique: true,
      required: true,
      immutable: true,
      default: () =>
        "BBT-" +
        new Date().getFullYear() +
        "-" +
        crypto.randomBytes(6).toString("hex").toUpperCase(),
    },
    teamName: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 60,
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z0-9]{2,6}$/,
    },
    teamLogo: { type: String, default: "" },
    teamColor: { type: String, default: "#006A60", match: /^#[0-9a-f]{6}$/i },
    owner: { ...ref, immutable: true, index: true },
    captain: { ...ref },
    viceCaptain: { ...ref, required: false, default: null },
    location: {
      state: { ...locationField },
      district: { ...locationField },
      village: { ...locationField, maxlength: 100 },
      pinCode: {
        type: String,
        match: /^[1-9]\d{5}$/,
        trim: true,
        select: false,
      },
    },
    description: { type: String, trim: true, maxlength: 300, default: "" },
    players: [
      {
        _id: false,
        player: { ...ref },
        role: {
          type: String,
          enum: ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"],
        },
        status: {
          type: String,
          enum: ["PENDING", "ACTIVE", "REMOVED"],
          default: "PENDING",
        },
        joinedAt: { type: Date, default: null },
      },
    ],
    pending: [
      {
        player: { ...ref },
        kind: { type: String, enum: ["INVITE", "REQUEST"], required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    status: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED", "ARCHIVED"],
      default: "ACTIVE",
    },
    isVerified: { type: Boolean, default: false },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);
teamSchema.index(
  { owner: 1, teamName: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "ACTIVE" },
    collation: { locale: "en", strength: 2 },
  },
);
teamSchema.index({
  "location.state": 1,
  "location.district": 1,
  "location.village": 1,
});
teamSchema.index({ "players.player": 1 });
teamSchema.index({ "pending.player": 1 });
module.exports = mongoose.models.Team || mongoose.model("Team", teamSchema);
