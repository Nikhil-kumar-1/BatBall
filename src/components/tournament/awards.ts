export const awards = {
  winnerPrize: "Winner",
  runnerUpPrize: "Runner-up",
  playerOfMatchPrize: "Player of the Match",
  playerOfSeriesPrize: "Player of the Series",
  bestBatsmanPrize: "Best Batsman",
  bestBowlerPrize: "Best Bowler",
  bestFielderPrize: "Best Fielder",
} as const;
export type Award = keyof typeof awards;
export const keys = Object.keys(awards) as Award[];
const marker = "🎁 BatBall gifts";
export function readGifts(raw = "") {
  const gifts: Partial<Record<Award, string>> = {};
  const rows = (raw || "").split("\n");
  const start = rows.lastIndexOf(marker);
  if (start < 0 || start === rows.length - 1) return { notes: raw, gifts };
  for (const row of rows.slice(start + 1)) {
    const key = keys.find((k) => row.startsWith(awards[k] + ": "));
    if (!key || gifts[key] !== undefined)
      return { notes: raw, gifts: {} as Partial<Record<Award, string>> };
    gifts[key] = row.slice(awards[key].length + 2);
  }
  return { notes: rows.slice(0, start).join("\n"), gifts };
}
export function writeGifts(
  notes: string,
  gifts: Partial<Record<Award, string>>,
) {
  const rows = keys
    .filter((k) => gifts[k])
    .map((k) => awards[k] + ": " + gifts[k]!.replace(/[\r\n]/g, " "));
  return rows.length
    ? [...(notes ? [notes] : []), marker, ...rows].join("\n")
    : notes;
}
export function cleanRewards(raw: string) {
  const { notes, gifts } = readGifts(raw);
  for (const k of keys) gifts[k] = gifts[k]?.trim();
  return writeGifts(notes.trim(), gifts);
}
export function prizeText(amount: number, raw: string | undefined, key: Award) {
  return (
    [
      amount > 0 ? "₹" + amount.toLocaleString("en-IN") : "",
      readGifts(raw).gifts[key]?.trim(),
    ]
      .filter(Boolean)
      .join(" + ") || "—"
  );
}
