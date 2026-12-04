// Blame awards. The host samples every player a few times per second:
// - Did they push toward the correct button, or away from it?
// - How often did they tap A? Did they vote for wrong clicks? Did they move at all?
// At the end we pick the winners and send every phone its own stats.

export type Tracker = {
  samples: number; // all samples while playing
  moveSamples: number; // samples where the joystick was pushed
  dirSamples: number; // samples where we could compare with the target
  helpfulSum: number; // sum of "how much toward the target" (-1..1)
  wrongWaySamples: number; // samples pushing away from the target
  taps: number; // times they tapped A (counted when the host gets the tap)
  wrongVotes: number; // wrong clicks this player voted for
};

export function newTracker(): Tracker {
  return {
    samples: 0,
    moveSamples: 0,
    dirSamples: 0,
    helpfulSum: 0,
    wrongWaySamples: 0,
    taps: 0,
    wrongVotes: 0,
  };
}

export type Award = {
  id: string;
  emoji: string;
  title: string;
  detail: string;
};

// What each phone gets at the end.
export type PersonalStats = {
  rightWayPct: number;
  taps: number;
  wrongVotes: number;
  movedPct: number;
};

export type AwardsEvent = {
  awards: Award[];
  personal: Record<string, PersonalStats>;
};

const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

// Record one sample for one player.
// target: unit vector from the cursor to the correct button, or null if unknown.
export function sample(
  t: Tracker,
  input: { x: number; y: number },
  target: { x: number; y: number } | null,
) {
  t.samples += 1;
  const strength = Math.hypot(input.x, input.y);
  if (strength < 0.25) return;
  t.moveSamples += 1;
  if (!target) return;
  const toward = (input.x * target.x + input.y * target.y) / strength; // -1 away .. 1 toward
  t.dirSamples += 1;
  t.helpfulSum += toward;
  if (toward < 0) t.wrongWaySamples += 1;
}

// Pick the winner for one award: the player with the highest score.
function best(
  trackers: Map<string, Tracker>,
  score: (t: Tracker) => number | null, // null = not enough data
): [string, Tracker] | null {
  let winner: [string, Tracker] | null = null;
  let winnerScore = -Infinity;
  for (const [id, t] of trackers) {
    const s = score(t);
    if (s !== null && s > winnerScore) {
      winner = [id, t];
      winnerScore = s;
    }
  }
  return winner;
}

export function pickAwards(trackers: Map<string, Tracker>): AwardsEvent {
  const awards: Award[] = [];
  const MIN = 8;

  const helpful = best(trackers, (t) => (t.dirSamples >= MIN ? t.helpfulSum / t.dirSamples : null));
  if (helpful) {
    const [id, t] = helpful;
    awards.push({
      id,
      emoji: "😇",
      title: "Most helpful",
      detail: `pushed the right way ${pct(t.dirSamples - t.wrongWaySamples, t.dirSamples)}% of the time`,
    });
  }

  const traitor = best(trackers, (t) => (t.dirSamples >= MIN ? t.wrongWaySamples / t.dirSamples : null));
  if (traitor && traitor[0] !== helpful?.[0]) {
    const [id, t] = traitor;
    awards.push({
      id,
      emoji: "😈",
      title: "Biggest traitor",
      detail: `pushed the WRONG way ${pct(t.wrongWaySamples, t.dirSamples)}% of the time`,
    });
  }

  const masher = best(trackers, (t) => (t.taps >= 3 ? t.taps : null));
  if (masher) {
    const [id, t] = masher;
    awards.push({
      id,
      emoji: "🔫",
      title: "Trigger happy",
      detail: `tapped A ${t.taps} times`,
    });
  }

  const clown = best(trackers, (t) => t.wrongVotes);
  if (clown && clown[1].wrongVotes > 0) {
    const [id, t] = clown;
    awards.push({
      id,
      emoji: "🤡",
      title: "Wrong-click champion",
      detail: `voted for ${t.wrongVotes} wrong click${t.wrongVotes > 1 ? "s" : ""}`,
    });
  }

  const ghost = best(trackers, (t) => (t.samples >= MIN * 2 ? -t.moveSamples / t.samples : null));
  if (ghost) {
    const [id, t] = ghost;
    awards.push({
      id,
      emoji: "👻",
      title: "The ghost",
      detail: `moved only ${pct(t.moveSamples, t.samples)}% of the time`,
    });
  }

  const personal: Record<string, PersonalStats> = {};
  for (const [id, t] of trackers) {
    personal[id] = {
      rightWayPct: pct(t.dirSamples - t.wrongWaySamples, t.dirSamples),
      taps: t.taps,
      wrongVotes: t.wrongVotes,
      movedPct: pct(t.moveSamples, t.samples),
    };
  }

  return { awards, personal };
}

// A title for a phone that did not win a big award.
export function personalTitle(s: PersonalStats) {
  if (s.movedPct < 15) return { emoji: "🪑", title: "Professional spectator" };
  if (s.rightWayPct >= 65) return { emoji: "🧭", title: "Team player" };
  if (s.rightWayPct <= 40) return { emoji: "🕵️", title: "Suspected double agent" };
  if (s.taps >= 25) return { emoji: "🔨", title: "Button masher" };
  if (s.wrongVotes >= 3) return { emoji: "🙈", title: "Enthusiastic but wrong" };
  return { emoji: "🙂", title: "Perfectly average clicker" };
}
