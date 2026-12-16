// Issue #18: an employee's profile photo, for signed-in people only.
import { connection } from "next/server";
import { getSignedInUser } from "@/server/current-user";
import { readEmployeePhoto } from "@/server/hr/photos";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!(await getSignedInUser())) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const photo = await readEmployeePhoto(id);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.bytes), {
    headers: { "content-type": photo.type, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
  });
}
