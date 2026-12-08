// First-run company setup: input rules and logo checks. Pure code, no I/O.
// Owner: Person A (Plan 5.1, M1). Used by the /setup form and its server action.
import { z } from "zod";

export const SIZE_BANDS = ["1-10", "11-50", "51-200", "201-300", "300+"] as const;
export const INDUSTRIES = ["Software", "Agency", "Services", "Trading", "Education", "NGO", "Other"] as const;

export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** Empty form fields arrive as "" and become undefined before validation. */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optionalText = (max: number) => z.preprocess(blankToUndefined, z.string().trim().max(max).optional());
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(blankToUndefined, z.enum(values).optional());

export const SetupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the company name").max(120),
    legalName: optionalText(160),
    industry: optionalEnum(INDUSTRIES),
    sizeBand: optionalEnum(SIZE_BANDS),
    address: optionalText(300),
    phone: optionalText(40),
    website: z.preprocess(
      blankToUndefined,
      z.string().trim().max(200).url("Enter a full web address, starting with https://").optional(),
    ),
    workStart: z.string().regex(/^\d{2}:\d{2}$/, "Use the 24-hour form, for example 09:30"),
    ownerName: z.string().trim().min(2, "Enter your name").max(120),
    ownerEmail: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
    password: z.string().min(12, "Use at least 12 characters"),
    confirmPassword: z.string(),
    // Optional second administrator (FR-M1-02). Both fields or neither; they get an invite, not a password.
    adminName: optionalText(120),
    adminEmail: z.preprocess(blankToUndefined, z.string().trim().toLowerCase().email("Enter a valid email address").max(200).optional()),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords do not match",
  })
  .refine((d) => !d.adminEmail || Boolean(d.adminName && d.adminName.length >= 2), {
    path: ["adminName"],
    message: "Enter the admin's name",
  })
  .refine((d) => !d.adminName || Boolean(d.adminEmail), {
    path: ["adminEmail"],
    message: "Enter the admin's email address",
  })
  .refine((d) => !d.adminEmail || d.adminEmail !== d.ownerEmail, {
    path: ["adminEmail"],
    message: "Use a different email from your own",
  });

export type SetupInput = z.infer<typeof SetupSchema>;

export type LogoKind = "png" | "jpg" | "webp";

/** Recognise the image type from its first bytes. The file name and browser type are not trusted. */
export function sniffLogo(bytes: Uint8Array): LogoKind | null {
  const b = bytes;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  )
    return "webp";
  return null;
}

export const MIME_FOR: Record<LogoKind, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};
