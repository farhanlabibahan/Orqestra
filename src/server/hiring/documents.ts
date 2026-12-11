// Application detail reads and the paste-text path (FR-M9-09). Every function starts with requireRole.
import { db } from "@/server/db";
import { chunkText } from "@/server/chunks";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";

export const MAX_PASTED_CHARS = 60000;

export async function getApplication(id: string) {
  await requireRole("RECRUITER", "ADMIN", "OWNER", "MANAGER");
  return db.application.findUnique({
    where: { id },
    include: {
      job: { select: { id: true, title: true } },
      candidate: true,
      documents: { orderBy: { createdAt: "asc" }, include: { _count: { select: { chunks: true } } } },
      consents: { orderBy: { grantedAt: "desc" } },
    },
  });
}

export type AddTextResult = { ok: true; chunks: number } | { ok: false; error: string };

/** Replaces a document's text with text typed or pasted by a recruiter, and rebuilds its chunks. */
export async function addDocumentText(documentId: string, text: string): Promise<AddTextResult> {
  const user = await requireRole("RECRUITER", "ADMIN", "OWNER");
  const clean = text.trim();
  if (clean.length < 20) return { ok: false, error: "Paste at least a few lines of text." };
  if (clean.length > MAX_PASTED_CHARS) return { ok: false, error: "That is too long. Paste the main parts only." };
  const doc = await db.document.findUnique({ where: { id: documentId }, select: { id: true, applicationId: true } });
  if (!doc) return { ok: false, error: "This document could not be found." };
  const chunks = chunkText(clean);
  await db.$transaction([
    db.documentChunk.deleteMany({ where: { documentId } }),
    db.document.update({ where: { id: documentId }, data: { text: clean } }),
    db.documentChunk.createMany({ data: chunks.map((t, ord) => ({ documentId, applicationId: doc.applicationId, ord, text: t })) }),
  ]);
  await emit(user.id, "document.text_added", "Document", documentId, { applicationId: doc.applicationId, chars: clean.length });
  return { ok: true, chunks: chunks.length };
}
