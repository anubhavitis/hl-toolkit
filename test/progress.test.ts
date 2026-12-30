import { expect, test } from "bun:test";
import { StepKind, StepStatus, begin, plan, settle } from "@/lib/progress";

const { ToManual, Move, Buy, ToUnified } = StepKind;
const { Todo, Active, Done, Failed } = StepStatus;
const all = plan([ToManual, Move, Buy, ToUnified]);
const statuses = (p: typeof all) => p.steps.map((s) => s.status);

test("steps complete in order", () => {
  let p = begin(all, ToManual);
  expect(statuses(p)).toEqual([Active, Todo, Todo, Todo]);
  p = begin(begin(p, Move), Buy);
  expect(statuses(p)).toEqual([Done, Done, Active, Todo]);
  p = settle(p, { ok: true, text: "Bought" });
  p = settle(begin(p, ToUnified), { ok: true });
  expect(statuses(p)).toEqual([Done, Done, Done, Done]);
  expect(p.results).toEqual([{ ok: true, text: "Bought" }]);
  expect(p.needsWallet).toBe(false);
});

test("a failed buy stays failed and keeps its message after switching back", () => {
  let p = settle(begin(all, Buy), { ok: false, text: "Buy failed" });
  p = settle(begin(p, ToUnified), { ok: true });
  expect(statuses(p)).toEqual([Todo, Todo, Failed, Done]);
  expect(p.results).toEqual([{ ok: false, text: "Buy failed" }]);
});
