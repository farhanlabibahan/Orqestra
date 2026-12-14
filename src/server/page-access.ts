// Page-level access check: true when the signed-in role holds the permission. Owner: Person A.
import { can, type Permission } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";

export async function allowed(permission: Permission): Promise<boolean> {
  const user = await getSignedInUser();
  return can(permission, user?.role);
}
