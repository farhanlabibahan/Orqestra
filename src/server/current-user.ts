import { cache } from "react";
import { dbForWorkspace } from "@/server/db";
import { readSession } from "@/server/session";

export const getSignedInUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  const user = await dbForWorkspace(session.ws).user.findUnique({
    where: { id: session.uid, active: true, onboardingPending: false },
    select: { id: true, name: true, email: true, role: true, locale: true, employee: { select: { title: true } } },
  });
  return user && user.role === session.role ? { ...user, workspace: session.ws } : null;
});
