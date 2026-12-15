import assert from "node:assert/strict";
import test from "node:test";

import { DEMO_PIECES } from "../content/catalogue.ts";
import { codBlocked, FREE_OVER, parcelsFor, STATE_NAMES, stateOf, zoneOf } from "./delivery.ts";

const piece = (id: string) => DEMO_PIECES.find((p) => p.id === id)!;
const monday = new Date(2026, 11, 14);

test("PIN codes land in the right state", () => {
  for (const [pin, state] of [["560001", "Karnataka"], ["416001", "Maharashtra"], ["403001", "Goa"], ["781001", "Assam"], ["190001", "Jammu & Kashmir"], ["834001", "Jharkhand"], ["800001", "Bihar"], ["248001", "Uttarakhand"]])
    assert.equal(stateOf(pin), state, pin);
  for (const bad of ["", "012345", "56000", "990001", "abcdef"]) assert.equal(stateOf(bad), null, bad);
});

test("every maker's state is one we can deliver from", () => {
  for (const p of DEMO_PIECES) assert.ok(STATE_NAMES.includes(p.maker.state), p.maker.state);
});

test("further away costs more and takes longer", () => {
  const lines = [{ piece: piece("market-kolhapuri"), qty: 1 }];
  const [near, far, remote] = ["400001", "700001", "790001"].map((pin) => parcelsFor(lines, pin, monday)[0]);
  assert.ok(near.options[0].fee < far.options[0].fee && far.options[0].fee < remote.options[0].fee);
  assert.ok(near.options[0].to < far.options[0].to && far.options[0].to < remote.options[0].to);
  assert.equal(remote.options.length, 1);
  assert.equal(zoneOf("", "Delhi"), "national");
});

test("one parcel per maker, and standard delivery is free over the limit", () => {
  const small = [{ piece: piece("clay-vase"), qty: 1 }];
  const big = [...small, { piece: piece("classic-kolhapuri"), qty: 1 }];
  assert.ok(parcelsFor(small, "560001", monday)[0].options[0].fee > 0);
  const parcels = parcelsFor(big, "560001", monday);
  assert.ok(690 + 1890 >= FREE_OVER);
  assert.equal(parcels.length, 2);
  assert.ok(parcels.every((p) => p.options[0].fee === 0 && p.options[1].fee > 0));
});

test("nothing is sent or delivered on a Sunday", () => {
  for (let i = 0; i < 14; i++)
    for (const o of parcelsFor([{ piece: piece("clay-vase"), qty: 1 }], "560001", new Date(2026, 11, 1 + i))[0].options)
      assert.ok(o.from.getDay() && o.to.getDay() && o.from <= o.to);
});

test("cash on delivery has limits", () => {
  assert.equal(codBlocked("560001", 2000), "");
  assert.ok(codBlocked("560001", 30000) && codBlocked("781001", 500));
});
