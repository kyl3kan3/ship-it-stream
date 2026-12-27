import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Store } from "../src/state.js";
import { Votes } from "../src/votes.js";

test("round close reads each ballot once and preserves the earliest tie", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ship-votes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = new Store(join(dir, "state.json"));
  const candidates = Array.from({ length: 100 }, (_, index) => ({
    id: String(index + 1),
    text: `Card ${index + 1}`,
    type: "component",
    user: "fixture",
    created: 100 - index,
  }));
  const ballots: Record<string, number> = {};
  const storedVotes = [1, 100, "1", 0, 101, 1.5];
  let reads = 0;
  for (const [index, value] of storedVotes.entries()) {
    Object.defineProperty(ballots, `viewer-${index}`, {
      enumerable: true,
      get() {
        reads++;
        return value;
      },
    });
  }
  store.data.queue = candidates;
  store.data.round = { candidates, ballots, endsAt: Date.now() - 1 };

  const votes = new Votes(store, 1_000, 100);
  const winner = votes.end();

  assert.equal(winner, candidates[99]);
  assert.equal(reads, storedVotes.length);
  assert.equal(store.data.round, undefined);
  assert.equal(store.data.queue.length, 99);
  assert.ok(store.data.queue.includes(candidates[0]));
  assert.ok(!store.data.queue.includes(candidates[99]));
});
