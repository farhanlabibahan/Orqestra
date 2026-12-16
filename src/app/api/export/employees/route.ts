// Issue #21: downloads every employee as CSV (Super Admin only, recorded as data.exported).
import { connection } from "next/server";
import { Forbidden } from "@/server/guard";
import { exportEmployeesCsv } from "@/server/hr/transfer";

export async function GET() {
  await connection();
  try {
    const { csv } = await exportEmployeesCsv();
    const day = new Date().toISOString().slice(0, 10);
    return new Response(`﻿${csv}`, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="orqestra-employees-${day}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof Forbidden) return new Response("Not found", { status: 404 });
    throw error;
  }
}
