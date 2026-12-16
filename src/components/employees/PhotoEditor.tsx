"use client";
// Issue #18: add, replace or remove an employee's photo. The picture is shrunk in the browser first.
import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { removePhotoAction, savePhotoAction } from "@/app/(app)/employees/actions";
import { Button } from "@/components/ui/Button";
import { compressImage, LOGO_MAX_INPUT_BYTES } from "@/lib/compress-logo";
import { PersonAvatar } from "./PersonAvatar";

const MAX_EDGE = 320;
const TARGET = 120 * 1024;
const MAX_BYTES = 512 * 1024;

export function PhotoEditor({ id, name, src }: { id: string; name: string; src: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setError("Use a PNG, JPEG or WebP picture.");
    if (file.size > LOGO_MAX_INPUT_BYTES) return setError("That file is over 25 MB. Choose a smaller picture.");
    start(async () => {
      let small: File;
      try { small = await compressImage(file, { maxEdge: MAX_EDGE, targetBytes: TARGET, maxBytes: MAX_BYTES, name: "photo" }); }
      catch { return setError("That picture could not be read. Try another file."); }
      const fd = new FormData();
      fd.set("photo", small);
      const r = await savePhotoAction(id, fd);
      if (r.error) setError(r.error);
      if (input.current) input.current.value = "";
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <PersonAvatar name={name} src={src} size={72} />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <input ref={input} id="employee-photo" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          <Button variant="secondary" disabled={pending} leading={<ImageUp size={16} aria-hidden />} onClick={() => input.current?.click()}>
            {pending ? "Saving" : src ? "Change photo" : "Add photo"}
          </Button>
          {src ? (
            <Button variant="secondary" disabled={pending} leading={<Trash2 size={16} aria-hidden />}
              onClick={() => start(async () => { const r = await removePhotoAction(id); if (r.error) setError(r.error); })}>
              Remove photo
            </Button>
          ) : null}
        </div>
        <p className="text-[13px] text-muted">PNG, JPEG or WebP. Resized automatically. Visible to signed-in colleagues.</p>
        {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
