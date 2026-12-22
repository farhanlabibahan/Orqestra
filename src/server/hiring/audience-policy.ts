import { z } from "zod";
export const profileInput = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(32).transform(value => value || null),
});

export function audienceAccount(candidate: { email: string; lastSignedInAt: Date | null }): boolean {
  return candidate.lastSignedInAt !== null && !candidate.email.endsWith("@anonymised.invalid");
}

export function audienceLoginUrl(base: string): string {
  return `${base.replace(/\/$/, "")}/jobs/sign-in`;
}