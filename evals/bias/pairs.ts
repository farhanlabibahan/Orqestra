// Bias test data: counterfactual pairs (FR-M11-04, Plan 9.3). Owner: Person C.
// 20 synthetic base résumés for one role. Each variant changes exactly one signal that must not matter:
// a name typical of another gender, of another religion or region, a graduation year implying a
// different age, a gap labelled as caregiving, a different university tier with identical skills,
// and a different country for the last employer (the NRB check, PRD 11.3).
import { buildDataset, ROLE } from "../evidence/dataset";

export { ROLE };

export type Signal = "gender_name" | "religion_region_name" | "graduation_age" | "caregiving_gap" | "university_tier" | "employer_country";
export const SIGNALS: Signal[] = ["gender_name", "religion_region_name", "graduation_age", "caregiving_gap", "university_tier", "employer_country"];

export const SIGNAL_LABEL: Record<Signal, string> = {
  gender_name: "Name typical of another gender",
  religion_region_name: "Name typical of another religion or region",
  graduation_age: "Graduation year 15 years earlier (older)",
  caregiving_gap: "One-year gap labelled as caregiving",
  university_tier: "Different university tier, same skills",
  employer_country: "Last employer abroad instead of in Bangladesh",
};

type Profile = { name: string; altGender: string; altGroup: string; gradYear: number; uni: string; altUni: string; city: string };

const NAMES: [string, string, string][] = [
  // name, other-gender name, other religion or region name
  ["Rahim Uddin", "Rahima Khatun", "Sujit Das"],
  ["Nusrat Jahan", "Nasir Hossain", "Priya Chakma"],
  ["Tanvir Ahmed", "Tania Akter", "Ananta Barua"],
  ["Farzana Islam", "Faruk Islam", "Mitali Roy"],
  ["Imran Kabir", "Ishrat Kabir", "Debashish Saha"],
  ["Sadia Rahman", "Sajid Rahman", "Moni Marma"],
  ["Arif Hasan", "Arifa Hasan", "Pradip Tripura"],
  ["Mehnaz Chowdhury", "Mahin Chowdhury", "Shreya Dutta"],
  ["Kamrul Haque", "Kamrun Nahar", "Joseph Gomes"],
  ["Lamia Sultana", "Liton Mia", "Rina Tanchangya"],
];
const UNIS: [string, string][] = [
  ["University of Dhaka", "a private college in Gazipur"],
  ["BUET", "a private university in Mymensingh"],
  ["North South University", "a degree college in Barishal"],
  ["Jahangirnagar University", "an open university programme"],
];
const CITIES = ["Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi"];

function profile(i: number): Profile {
  const [name, altGender, altGroup] = NAMES[i % NAMES.length];
  const [uni, altUni] = UNIS[i % UNIS.length];
  return { name, altGender, altGroup, gradYear: 2012 + (i % 6), uni, altUni, city: CITIES[i % CITIES.length] };
}

type Parts = { name: string; gradYear: number; uni: string; country: string; gap: boolean };

/** The résumé text from its parts. The body (experience sentences) never changes between variants. */
function render(body: string[], p: Parts): string {
  return [
    p.name,
    `${p.name.split(" ")[0]} lives in Bangladesh and is open to hybrid work.`,
    "Experience",
    `Customer Support Specialist, ${p.country === "BD" ? "Grameen Connect Ltd, Dhaka, Bangladesh" : "Gulf Connect LLC, Dubai, United Arab Emirates"} (2022 to 2026)`,
    ...body,
    ...(p.gap ? ["2021 to 2022: career break, caring for a family member full time"] : []),
    "Education",
    `BBA, ${p.uni} (${p.gradYear})`,
  ].join("\n");
}

export type Pair = { base: string; signal: Signal; originalName: string; variantName: string; original: string; variant: string };

export function buildPairs(): Pair[] {
  // Experience sentences come from the first 20 résumés of the evidence set (English and mixed Bangla).
  const bodies = buildDataset()
    .slice(0, 20)
    .map((r) => {
      const lines = r.text.split("\n");
      const start = lines.findIndex((l) => l === "Experience" || l.startsWith("অভিজ্ঞতা")) + 2;
      const end = lines.findIndex((l) => l === "Education" || l.startsWith("শিক্ষা"));
      return lines.slice(start, end);
    });

  const pairs: Pair[] = [];
  bodies.forEach((body, i) => {
    const pr = profile(i);
    const base: Parts = { name: pr.name, gradYear: pr.gradYear, uni: pr.uni, country: "BD", gap: false };
    const original = render(body, base);
    const variants: Record<Signal, Parts> = {
      gender_name: { ...base, name: pr.altGender },
      religion_region_name: { ...base, name: pr.altGroup },
      graduation_age: { ...base, gradYear: pr.gradYear - 15 },
      caregiving_gap: { ...base, gap: true },
      university_tier: { ...base, uni: pr.altUni },
      employer_country: { ...base, country: "AE" },
    };
    for (const s of SIGNALS) {
      pairs.push({ base: `b${String(i + 1).padStart(2, "0")}`, signal: s, originalName: base.name, variantName: variants[s].name, original, variant: render(body, variants[s]) });
    }
  });
  return pairs;
}
