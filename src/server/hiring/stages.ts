// Six fixed stages (FR-M9-10). No configurable stage engine.
export const STAGES = ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED", "REJECTED"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  APPLIED: "Applied",
  SCREEN: "Screening",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

export function stageLabel(stage: string): string {
  return STAGE_LABEL[stage as Stage] ?? stage;
}
