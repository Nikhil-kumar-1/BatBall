const mongoose = require("mongoose");
const text = (maxlength, required = false) => ({
  type: String,
  trim: true,
  maxlength,
  required,
});
const choice = (values, fallback) => ({
  type: String,
  enum: values,
  default: fallback,
  required: true,
});
const integer = (min, fallback) => ({
  type: Number,
  min,
  default: fallback,
  required: true,
  validate: Number.isSafeInteger,
});
const money = () => integer(0, 0);
const date = () => ({
  type: String,
  required: true,
  validate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00Z");
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  },
});
const schema = new mongoose.Schema(
  {
    // Set organizer from the authenticated MongoDB account in the controller.
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    tournamentName: { ...text(120, true), minlength: 3 },
    // Store the uploaded HTTPS URL here, never a local device path.
    bannerUri: { type: String, match: /^https:\/\//, default: null },
    organizerName: { ...text(60, true), minlength: 2 },
    organizerPhone: {
      type: String,
      required: true,
      match: /^[6-9]\d{9}$/,
      select: false,
    },
    state: text(80, true),
    district: text(80, true),
    village: text(100, true),
    groundName: text(150, true),
    groundAddress: text(300),
    pinCode: { type: String, match: /^[1-9]\d{5}$/ },
    startDate: date(),
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    endDate: date(),
    registrationDeadline: date(),
    description: text(3000),
    format: choice(["KNOCKOUT", "LEAGUE", "LEAGUE_KNOCKOUT"], "KNOCKOUT"),
    eligibility: choice(
      ["VILLAGE_WISE", "OPEN", "SELECTED_VILLAGES"],
      "VILLAGE_WISE",
    ),
    ballType: choice(["TENNIS", "LEATHER", "RUBBER"], "TENNIS"),
    selectedVillages: [text(100, true)],
    totalTeams: integer(2, 16),
    overs: integer(1, 10),
    squadSize: integer(1, 15),
    playingPlayers: integer(1, 11),
    substitutePlayers: integer(0, 4),
    maxOversPerBowler: integer(1, 2),
    allowSuperOver: { type: Boolean, default: true },
    allowLastManBatting: { type: Boolean, default: false },
    rules: [text(500, true)],
    entryFee: money(),
    winnerPrize: money(),
    runnerUpPrize: money(),
    playerOfMatchPrize: money(),
    playerOfSeriesPrize: money(),
    bestBatsmanPrize: money(),
    bestBowlerPrize: money(),
    bestFielderPrize: money(),
    additionalRewards: text(1500),
    acceptedTerms: { type: Boolean, required: true, default: false },
    status: choice(
      ["DRAFT", "OPEN", "CLOSED", "LIVE", "COMPLETED", "CANCELLED"],
      "DRAFT",
    ),
  },
  { timestamps: true },
);
schema.pre("validate", function () {
  if (this.endDate < this.startDate)
    this.invalidate("endDate", "End date must be on or after start date.");
  if (this.registrationDeadline > this.startDate)
    this.invalidate(
      "registrationDeadline",
      "Registration must close by the start date.",
    );
  if (this.playingPlayers + this.substitutePlayers !== this.squadSize)
    this.invalidate(
      "squadSize",
      "Playing players and substitutes must add up to squad size.",
    );
  if (this.maxOversPerBowler > this.overs)
    this.invalidate(
      "maxOversPerBowler",
      "Bowler limit exceeds innings length.",
    );
  if (
    this.eligibility === "SELECTED_VILLAGES" &&
    !this.selectedVillages?.length
  )
    this.invalidate("selectedVillages", "Select at least one village.");
  if (this.status !== "DRAFT" && !this.acceptedTerms)
    this.invalidate("acceptedTerms", "Accept the terms before publishing.");
});
schema.index({ organizer: 1, createdAt: -1 });
schema.index({ status: 1, startDate: 1 });
module.exports =
  mongoose.models.Tournament || mongoose.model("Tournament", schema);
