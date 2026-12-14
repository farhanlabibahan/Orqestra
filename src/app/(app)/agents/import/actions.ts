"use server";

import { Forbidden } from "@/server/guard";
import { revalidatePath } from "next/cache";
import { ImportError, MAX_IMPORT_BYTES, applyImport, previewImport, type ImportKind } from "@/server/agents/imports";

export type ImportState = {
  error?: string;
  preview?: Awaited<ReturnType<typeof previewImport>>;
  kind?: ImportKind;
};

export async function previewImportAction(_previous: ImportState, form: FormData): Promise<ImportState> {
  try {
    const kind = form.get("kind");
    const file = form.get("csv");
    if (kind !== "employees" && kind !== "candidates") return { error: "Choose an import type." };
    if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file." };
    if (file.size > MAX_IMPORT_BYTES) return { error: "Use a CSV file smaller than 512 KB." };
    return { kind, preview: await previewImport(kind, await file.text()) };
  } catch (error) {
    if (error instanceof ImportError) return { error: error.message };
    if (error instanceof Forbidden) return { error: "You do not have access to import records." };
    return { error: "Could not preview this file. Try again." };
  }
}

export async function applyImportAction(token: string): Promise<{ error?: string; applied?: { create: number; update: number; reject: number } }> {
  try {
    const applied = await applyImport(token);
    revalidatePath("/employees");
    revalidatePath("/hiring");
    return { applied };
  } catch (error) {
    if (error instanceof ImportError) return { error: error.message };
    if (error instanceof Forbidden) return { error: "You do not have access to import records." };
    return { error: "Could not apply the import. Preview the file again and retry." };
  }
}
