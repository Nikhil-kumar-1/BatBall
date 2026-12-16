function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { client: true });
}
function lineup(body, rosters, size) {
  check(
    size >= 2 &&
      [0, 1].includes(body.toss) &&
      ["Bat", "Bowl"].includes(body.choice),
    "Select toss and decision. At least two players required.",
  );
  const teams = rosters.map((names, i) => {
    const p = body.teams?.[i],
      ids = p?.ids;
    check(
      Array.isArray(ids) &&
        ids.length === size &&
        new Set(ids).size === size &&
        ids.every((x) => Number.isInteger(x) && x >= 0 && x < names.length) &&
        ids.includes(p.captain) &&
        ids.includes(p.keeper),
      "Choose the playing sides, captains and keepers.",
    );
    return {
      names: ids.map((x) => names[x]),
      captain: ids.indexOf(p.captain),
      keeper: ids.indexOf(p.keeper),
    };
  });
  return {
    teams,
    toss: body.toss,
    choice: body.choice,
    first: body.choice === "Bat" ? body.toss : 1 - body.toss,
  };
}
function replay(setup, events, t) {
  const innings = [];
  function start(side) {
    const bat = setup.teams[side].names.map((name) => ({
      name,
      r: 0,
      b: 0,
      fours: 0,
      sixes: 0,
      out: false,
    }));
    const bowl = setup.teams[1 - side].names.map((name) => ({
      name,
      b: 0,
      r: 0,
      w: 0,
      catches: 0,
      runouts: 0,
      stumpings: 0,
    }));
    innings.push({
      side,
      bat,
      bowl,
      r: 0,
      w: 0,
      b: 0,
      x: 0,
      y: 1,
      log: [],
      falls: [],
      stands: [],
      part: { r: 0, b: 0 },
      free: false,
      bowler: -1,
      prev: -1,
      recent: [],
      done: false,
    });
  }
  start(setup.first);
  for (const event of events) {
    const i = innings.at(-1);
    if (event === "super") {
      check(
        t.allowSuperOver &&
          i.done &&
          innings.length % 2 === 0 &&
          innings.at(-2).r === i.r,
        "Super over unavailable.",
      );
      start(i.side);
      continue;
    }
    if (event === "next") {
      check(i.done && innings.length % 2 === 1, "Finish the first innings.");
      start(1 - i.side);
      continue;
    }
    check(!i.done, "Innings complete.");
    if (event === "end") {
      i.done = true;
      continue;
    }
    if (typeof event === "number") {
      check(
        i.bowler === -1 &&
          Number.isInteger(event) &&
          i.bowl[event] &&
          event !== i.prev &&
          i.bowl[event].b < t.maxOversPerBowler * 6,
        "Select a different eligible bowler.",
      );
      i.bowler = event;
      continue;
    }
    const swap = () => {
      if (i.y >= 0) [i.x, i.y] = [i.y, i.x];
    };
    const stamp = () => Math.floor(i.b / 6) + "." + (i.b % 6);
    if (event === "swap") {
      check(i.y >= 0, "No second batter.");
      swap();
      continue;
    }
    const detail = typeof event === "object" && event !== null ? event : null;
    const kind = detail ? detail.kind : event === "W" ? "Wicket" : "";
    const hurt = kind === "Retired hurt",
      runout = kind === "Run out";
    if (detail)
      check(
        [
          "Bowled",
          "Caught",
          "LBW",
          "Stumped",
          "Hit wicket",
          "Run out",
          "Retired hurt",
        ].includes(kind),
        "Choose a valid dismissal.",
      );
    const bow = i.bowl[i.bowler],
      bat = i.bat[i.x];
    check((bow || hurt) && bat, "Choose bowler first.");
    const victim = detail ? detail.out : i.x;
    if (kind) {
      check(
        Number.isInteger(victim) &&
          victim >= 0 &&
          (victim === i.x || ((hurt || runout) && victim === i.y)),
        "Choose a current batter.",
      );
      if (!hurt && !runout && detail)
        check(!i.free, "Only a run out can be entered on a free hit.");
    }
    const code = detail ? "W" : event;
    check(
      [
        "0",
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "W",
        "Wd",
        "Nb",
        "B1",
        "B2",
        "B3",
        "B4",
        "Lb1",
        "Lb2",
        "Lb3",
        "Lb4",
        "Nb1",
        "Nb2",
        "Nb3",
        "Nb4",
        "Nb6",
      ].includes(code),
      "Unknown ball.",
    );
    const bye = /^(B|Lb)/.test(code),
      nb = code.startsWith("Nb"),
      wide = code === "Wd",
      legal = !wide && !nb && !hurt;
    const runs = runout ? detail.runs : Number(code.slice(-1)) || 0;
    check(
      Number.isInteger(runs) && runs >= 0 && runs <= (runout ? 3 : 6),
      "Invalid runs.",
    );
    const add = runs + Number(wide || nb);
    if (runout && innings.length % 2 === 0)
      check(
        i.r + add <= innings.at(-2).r,
        "Target reached before the wicket. Record just the runs.",
      );
    const over = Math.floor(i.b / 6) + 1;
    const at = Math.floor(i.b / 6) + "." + ((i.b % 6) + 1);
    if (!hurt) {
      i.r += add;
      if (!bye) {
        bow.r += add;
        bat.r += runs;
        if (runs === 4) bat.fours++;
        if (runs === 6) bat.sixes++;
      }
      if (!wide) bat.b++;
      if (legal) {
        i.b++;
        bow.b++;
        i.free = false;
      }
      if (nb) i.free = true;
      if (i.newOver) i.recent = [];
      i.recent.push(runout && runs ? "W+" + runs : code);
      i.newOver = false;
      i.part.r += add;
      i.part.b += Number(legal);
    }
    if (runs % 2) swap();
    let text = "";
    if (kind) {
      const player = i.bat[victim];
      const fieldIndex =
        kind === "Stumped" ? setup.teams[1 - i.side].keeper : detail?.fielder;
      const f = i.bowl[fieldIndex];
      if (runout || kind === "Caught" || kind === "Stumped") {
        check(Number.isInteger(fieldIndex) && !!f, "Choose a fielder.");
        if (kind === "Caught") f.catches++;
        if (runout) f.runouts++;
        if (kind === "Stumped") f.stumpings++;
      }
      player.out = !hurt;
      player.retired = hurt;
      player.how = hurt
        ? kind
        : runout
          ? "Run out · " + f.name
          : kind === "Caught"
            ? "c " + f.name + " b " + bow.name
            : kind === "Stumped"
              ? "st " + f.name + " b " + bow.name
              : kind + " · b " + bow.name;
      if (!hurt) {
        i.w++;
        if (!runout) bow.w++;
        i.falls.push({
          name: player.name,
          at: stamp(),
          score: i.r + "/" + i.w,
          how: player.how,
        });
      }
      text =
        player.name +
        " · " +
        player.how +
        (runs ? " · " + runs + " completed" : "");
      i.stands.push({
        ...i.part,
        names: [i.bat[i.x].name, i.bat[i.y]?.name].filter(Boolean).join(" + "),
      });
      i.part = { r: 0, b: 0 };
      const candidates = i.bat
        .map((_, j) => j)
        .filter((j) => !i.bat[j].out && j !== i.x && j !== i.y);
      const lastBall =
        i.b >= (innings.length > 2 ? 1 : t.overs) * 6 ||
        (innings.length > 2 && i.w >= 2);
      if (!lastBall && candidates.length) {
        const incoming = detail ? detail.next : candidates[0];
        check(
          candidates.includes(incoming),
          "Select an available next batter.",
        );
        const returning = i.bat[incoming];
        returning.retired = false;
        returning.how = "";
        if (i.x === victim) i.x = incoming;
        else i.y = incoming;
        text += " · In: " + returning.name;
        if (runout) {
          check(
            typeof detail.incomingFaces === "boolean",
            "Choose who faces next.",
          );
          if ((i.x === incoming) !== detail.incomingFaces && i.y >= 0) swap();
        }
      } else if (!lastBall && t.allowLastManBatting && i.y !== -1) {
        i.x = i.x === victim ? i.y : i.x;
        i.y = -1;
      } else i.done = true;
    }
    i.log.push({
      over,
      at: hurt ? stamp() : at,
      mark: hurt ? "RH" : kind ? "W" : code,
      add,
      text: hurt
        ? text
        : bow.name +
          " to " +
          bat.name +
          " · " +
          (text ||
            { Wd: "Wide", Nb: "No ball", 0: "Dot ball", 4: "FOUR", 6: "SIX" }[
              code
            ] ||
            (bye || nb ? code : add + " run" + (add === 1 ? "" : "s"))),
    });
    if (legal && i.b % 6 === 0) {
      if (!(runout && detail && i.y !== -1)) swap();
      i.prev = i.bowler;
      i.bowler = -1;
      i.newOver = true;
    }
    if (
      i.b >= (innings.length > 2 ? 1 : t.overs) * 6 ||
      (innings.length > 2 && i.w >= 2) ||
      (innings.length % 2 === 0 && i.r > innings.at(-2).r)
    )
      i.done = true;
  }
  const [a, b] = innings.slice(-2),
    complete = innings.length % 2 === 0 && !!b?.done;
  const winner = !complete || a.r === b.r ? null : a.r > b.r ? a.side : b.side;
  return { innings, complete, winner };
}
module.exports = { replay, lineup, check };
