// Page-level access check: true when the signed-in role holds the permission. Owner: Person A.
import { can, type Permission, type RoleName } from "@/lib/roles";
import { auth } from "@/server/auth";

export async function allowed(permission: Permission): Promise<boolean> {
  const s = await auth();
  return can(permission, s?.user.role as RoleName | undefined);
}
