import { describe, it, expect } from "vitest";
import { RoundBuckets } from "../../../src/convenience/RoundBuckets.js";
import { RoundEndReason } from "../../../src/enums/RoundEndReason.js";

describe("RoundBuckets", () => {
  const end = { reason: RoundEndReason.CTWin };

  it("commits a round whose round_end is missing once the round count moves on", () => {
    let created = 0;
    const closed: number[] = [];
    const buckets = new RoundBuckets<number>(
      () => ++created,
      (bucket) => closed.push(bucket),
    );
    buckets.open();
    buckets.onRoundsPlayed(28);
    buckets.onRoundsPlayed(29);
    buckets.close(end);

    expect([buckets.at(0), buckets.at(1), buckets.at(2)]).toEqual([1, 2, undefined]);
    expect(closed).toEqual([1, 2]);
  });

  it("does not commit twice when round_end is present, nor on a restart", () => {
    let created = 0;
    const buckets = new RoundBuckets<number>(() => ++created);
    buckets.open();
    buckets.onRoundsPlayed(0);
    buckets.close(end);
    buckets.onRoundsPlayed(1);
    buckets.open(); // begin_new_match, the count is reset a moment later
    buckets.onRoundsPlayed(1);
    buckets.onRoundsPlayed(0);
    buckets.close(end);

    expect([buckets.at(0), buckets.at(1), buckets.at(2)]).toEqual([1, 2, undefined]);
  });
});
