import type { PrismaClient } from "@prisma/client";
import { LATE_SPEC, LEAVE_CHASER_SPEC } from "@/server/ai/providers/fixtures";
import { createClient, db } from "@/server/db";
import { demoDatabaseUrl } from "@/server/workspace";

const builtins = [
  { id: "builtin-late-arrival", spec: LATE_SPEC, request: "Notify managers of today’s late arrivals." },
  { id: "builtin-pending-leave", spec: LEAVE_CHASER_SPEC, request: "Remind managers of leave requests pending for more than two days." },
];

export async function seedAgents(client?: PrismaClient): Promise<void> {
  if (!client && process.argv.includes("--demo")) {
    const real = process.env.DATABASE_URL;
    if (!real) throw new Error("DATABASE_URL is required to seed demo agents.");
    const url = demoDatabaseUrl(real);
    if (new URL(real).pathname === new URL(url).pathname) {
      throw new Error("The demo database must differ from the real one.");
    }
    const demo = createClient(url);
    try {
      await seedAgents(demo);
    } finally {
      await demo.$disconnect();
    }
    return;
  }
  const target = client ?? db;
  await target.$transaction(builtins.map(({ id, spec, request }) => target.agentDefinition.upsert({
    where: { id },
    update: {},
    create: {
      id, name: spec.name, status: "PUBLISHED", builtin: true, authorId: "system",
      versions: { create: {
        number: 1, spec, request, reviewerId: "system", publishedAt: new Date(),
        assumptions: { authorId: "system", promptVersion: "builtin-v1", assumptions: [], unsupported: [], reviewState: "draft" },
      } },
    },
  })));
}
