import { expect, it } from "vitest";
import { HANDOVER_SPEC } from "@/server/ai/providers/fixtures";
import { renderSpec } from "./render-spec";

it("describes the handover rule directly from its conditions, schedule, recipient and limits", () => {
  expect(Object.fromEntries(renderSpec(HANDOVER_SPEC))).toMatchObject({
    "Picks records where": "kind is HANDOVER and state is OPEN and successor accepted at has no value and last working day is due within 5 working days",
    Runs: "Every working weekday at 09:00",
    Creates: "a task proposal for the person’s manager",
    Limits: "Up to 20 per run and 20 per day",
  });
});
