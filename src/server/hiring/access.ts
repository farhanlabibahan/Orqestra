import { redirect } from "next/navigation";
import { Forbidden } from "@/server/guard";

/** For pages: a Forbidden error from a server function sends the visitor to the dashboard. */
export async function orRedirect<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Forbidden) redirect("/dashboard");
    throw e;
  }
}
