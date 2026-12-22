// Organisation profile and first-run setup (Plan 5.1). Owner: Person A.
import type { SetupConnections } from "@/lib/setup-connections";
import { hash } from "bcryptjs";
import { databaseUrl } from "@/server/database-config";
import { Prisma, type PrismaClient } from "@prisma/client";
import { redirect } from "next/navigation";
import { dbForWorkspace } from "@/server/db";
import { getWorkspace, type Workspace } from "@/server/workspace";
import { saveLogo } from "@/server/storage";
import { DEFAULT_POLICY } from "@/lib/hr-policy";
import { DEFAULT_LEAVE_TYPES } from "@/lib/leave-rules";
import { sniffLogo, LOGO_MAX_BYTES, type LogoKind, type SetupInput } from "@/lib/setup-schema";

/** Prisma's connection-level failures (P10xx): server down, database missing, bad credentials. */
const UNREACHABLE_KINDS = new Set(["DatabaseNotReachable", "DatabaseDoesNotExist", "DatabaseAccessDenied", "AuthenticationFailed", "TlsConnectionError", "ConnectionClosed", "SocketTimeout"]);
export function isDatabaseUnreachable(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) return true;
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (/^P10\d\d$/.test(err.code)) return true;
  // Raw queries report the same driver failures as P2010 with the adapter's error kind.
  const kind = (err.meta as { driverAdapterError?: { cause?: { kind?: unknown } } } | undefined)?.driverAdapterError?.cause?.kind;
  return typeof kind === "string" && UNREACHABLE_KINDS.has(kind);
}

/** Issue #13: an unreachable database shows a recovery page instead of a server error. */
function unreachable(err: unknown): never | void {
  if (isDatabaseUnreachable(err)) redirect("/database-unavailable");
}

/** True once the real company has been set up. */
export async function isSetupComplete(): Promise<boolean> {
  if (!databaseUrl()) return false;
  try { return (await dbForWorkspace("real").organisation.count()) > 0; }
  catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") return false;
    unreachable(err);
    throw err;
  }
}

export async function getOrganisation(workspace: Workspace = getWorkspace()) {
  if (!databaseUrl()) return null;
  try { return await dbForWorkspace(workspace).organisation.findFirst({ select: { name: true, logoPath: true, legalName: true } }); }
  catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") return null;
    unreachable(err);
    throw err;
  }
}

export class SetupError extends Error {
  constructor(message: string, readonly alreadyComplete = false) { super(message); }
}

/**
 * Creates the organisation, its policy row and the Owner account in one transaction.
 * Refuses when setup is already complete. The password is stored only as a bcrypt hash.
 */
export async function completeSetup(input: SetupInput, logo: { bytes: Uint8Array } | null, connections?: SetupConnections, client: PrismaClient = dbForWorkspace("real")) {
  let logoKind: LogoKind | null = null;
  if (logo) {
    if (logo.bytes.length > LOGO_MAX_BYTES) throw new SetupError("The logo must be 2 MB or smaller.");
    logoKind = sniffLogo(logo.bytes);
    if (!logoKind) throw new SetupError("The logo must be a PNG, JPEG or WebP image.");
  }

  const passwordHash = await hash(input.password, 12);

  const result = await client.$transaction(async (tx) => {
    // Serialize setup submissions so two tabs cannot create two companies.
    await tx.$executeRaw`LOCK TABLE "Organisation" IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.organisation.count()) throw new SetupError("Setup is already complete.", true);
    const logoPath = logo && logoKind ? await saveLogo(logo.bytes, logoKind) : null;
    const org = await tx.organisation.create({
      data: {
        name: input.name,
        legalName: input.legalName,
        industry: input.industry,
        sizeBand: input.sizeBand,
        address: input.address,
        phone: input.phone,
        website: input.website,
        logoPath,
        ...(connections && connections.aiProvider !== "configured" ? { aiConnection: { ...connections, ...(connections.aiProvider === "mock" ? { aiUrl: "", aiModel: "" } : {}) } } : {}),
      },
    });
    await tx.orgPolicy.create({
      data: {
        orgId: org.id,
        timezone: DEFAULT_POLICY.timezone,
        workStart: input.workStart,
        graceMinutes: DEFAULT_POLICY.graceMinutes,
        standardHours: DEFAULT_POLICY.standardHours,
        weekendDays: DEFAULT_POLICY.weekendDays,
      },
    });
    const owner = await tx.user.create({
      data: {
        email: input.ownerEmail,
        name: input.ownerName,
        passwordHash,
        role: "SUPER_ADMIN",
        timeZone: DEFAULT_POLICY.timezone,
      },
    });
    // The owner is also a person in the company: they appear in the directory and can check in.
    await tx.employee.create({ data: { userId: owner.id, title: "Super Admin", startDate: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())) } });
    // Editable defaults (FR-M4-01); the employer confirms them against the Labour Act and contracts.
    await tx.leaveType.createMany({ data: DEFAULT_LEAVE_TYPES.map((t) => ({ ...t })) });
    let adminEmployeeId: string | null = null;
    let adminUserId: string | null = null;
    if (input.adminName && input.adminEmail) {
      // A second administrator (FR-M1-02). No password yet: the Owner sends them an invite from their page.
      const admin = await tx.user.create({ data: { email: input.adminEmail, name: input.adminName, role: "ADMIN", active: false, onboardingEmail: input.adminEmail, onboardingPending: true, timeZone: DEFAULT_POLICY.timezone } });
      const adminEmp = await tx.employee.create({ data: { userId: admin.id, title: "Administrator", startDate: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())) } });
      adminUserId = admin.id;
      adminEmployeeId = adminEmp.id;
    }
    if (adminUserId) await tx.event.create({ data: { actorId: owner.id, verb: "user.invited", subjectType: "User", subjectId: adminUserId, meta: { role: "ADMIN", at: "setup" } } });
    await tx.event.create({ data: { actorId: owner.id, verb: "organisation.setup", subjectType: "Organisation", subjectId: org.id, meta: { hasLogo: Boolean(logoPath) } } });
    return { orgId: org.id, ownerId: owner.id, adminEmployeeId, adminUserId, hasLogo: Boolean(logoPath) };
  }, { timeout: 120_000, maxWait: 30_000 }); // the default 5 s is too short when the database is far away

  return result;
}
