// Organisation profile and first-run setup (Plan 5.1). Owner: Person A.
import type { SetupConnections } from "@/lib/setup-connections";
import { hash } from "bcryptjs";
import { dbForWorkspace } from "@/server/db";
import { getWorkspace, type Workspace } from "@/server/workspace";
import { emit } from "@/server/events";
import { saveLogo } from "@/server/storage";
import { DEFAULT_POLICY } from "@/lib/hr-policy";
import { DEFAULT_LEAVE_TYPES } from "@/lib/leave-rules";
import { sniffLogo, LOGO_MAX_BYTES, type LogoKind, type SetupInput } from "@/lib/setup-schema";

/** True once the real company has been set up. */
export async function isSetupComplete(): Promise<boolean> {
  return (await dbForWorkspace("real").organisation.count()) > 0;
}

export async function getOrganisation(workspace: Workspace = getWorkspace()) {
  return dbForWorkspace(workspace).organisation.findFirst({ select: { name: true, logoPath: true, legalName: true } });
}

export class SetupError extends Error {}

/**
 * Creates the organisation, its policy row and the Owner account in one transaction.
 * Refuses when setup is already complete. The password is stored only as a bcrypt hash.
 */
export async function completeSetup(input: SetupInput, logo: { bytes: Uint8Array } | null, connections?: SetupConnections) {
  let logoKind: LogoKind | null = null;
  if (logo) {
    if (logo.bytes.length > LOGO_MAX_BYTES) throw new SetupError("The logo must be 2 MB or smaller.");
    logoKind = sniffLogo(logo.bytes);
    if (!logoKind) throw new SetupError("The logo must be a PNG, JPEG or WebP image.");
  }

  const passwordHash = await hash(input.password, 12);

  const result = await dbForWorkspace("real").$transaction(async (tx) => {
    // Serialize setup submissions so two tabs cannot create two companies.
    await tx.$executeRaw`LOCK TABLE "Organisation" IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.organisation.count()) throw new SetupError("Setup is already complete.");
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
    return { orgId: org.id, ownerId: owner.id, adminEmployeeId, adminUserId, hasLogo: Boolean(logoPath) };
  });

  if (result.adminUserId) await emit(result.ownerId, "user.invited", "User", result.adminUserId, { role: "ADMIN", at: "setup" });
  await emit(result.ownerId, "organisation.setup", "Organisation", result.orgId, { hasLogo: result.hasLogo });
  return result;
}
