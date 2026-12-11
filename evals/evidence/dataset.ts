// Evidence evaluation set (FR-M11-03, Plan 9.2). Owner: Person C.
// 30 synthetic résumés for one role with 6 criteria. Names are removed. 10 mix Bangla and English
// and name local institutions. Each résumé is built from sentences that either support a criterion,
// look related but do not support it (distractors), or say nothing about it.
// `designed` records what each résumé was written to support. It is the author's intent, not a human mark:
// two team members still mark every criterion in labels.json (see README.md).
import { DEMO_JOB } from "../../prisma/fixtures/resumes/data";

export const ROLE = { title: DEMO_JOB.title, criteria: DEMO_JOB.criteria };
type Cid = "c1" | "c2" | "c3" | "c4" | "c5" | "c6";

const SUPPORT: Record<Cid, string[]> = {
  c1: [
    "Leads a support team of 7 agents across two shifts.",
    "Managed a team of six customer care agents, including rosters and coaching.",
    "Supervised 9 call-centre staff and ran the daily briefing.",
    "Team lead for 5 support executives at a payments start-up.",
  ],
  c2: [
    "Handles escalated customer issues end to end, from the first call to closure.",
    "Took over complaints escalated by agents and resolved them directly with the customer.",
    "Owned escalations for corporate clients until each case was fully closed.",
  ],
  c3: [
    "Writes clear help-centre articles for every new product feature.",
    "Wrote 40 knowledge-base articles that reduced repeat tickets.",
    "Maintained the FAQ and the how-to guides on the help centre.",
  ],
  c4: [
    "Uses a ticketing tool such as Zendesk every day, including macros and views.",
    "Handled all tickets in Freshdesk with tags and automations.",
    "Daily work in Zendesk and Jira Service Management.",
  ],
  c5: [
    "Reports weekly on response and resolution times to the head of service.",
    "Prepared a weekly report on first-response time and resolution time.",
    "Sent a Monday summary of average handling time and resolution time to management.",
  ],
  c6: [
    "Communicates in English and Bangla with customers by phone and chat.",
    "Languages: Bangla (native), English (fluent, daily written use with customers).",
    "Serves customers in Bangla and English over phone, email and chat.",
  ],
};

// Bangla sentences that support a criterion, used in the mixed résumés.
const SUPPORT_BN: Partial<Record<Cid, string[]>> = {
  c1: ["৮ জনের একটি গ্রাহকসেবা দল পরিচালনা করেছি এবং প্রতিদিন দলের মিটিং নিয়েছি।"],
  c2: ["জটিল অভিযোগ শুরু থেকে শেষ পর্যন্ত নিজে গ্রাহকের সাথে সমাধান করেছি।"],
  c5: ["প্রতি সপ্তাহে রেসপন্স টাইম ও রেজলিউশন টাইমের রিপোর্ট ব্যবস্থাপককে দিয়েছি।"],
  c6: ["বাংলা ও ইংরেজি দুই ভাষাতেই গ্রাহকদের সাথে ফোন ও চ্যাটে কথা বলি।"],
};

// Related wording that does not meet the criterion.
const DISTRACT: Record<Cid, string[]> = {
  c1: ["Worked in a support team of 12 people.", "Guided 2 interns for one summer."],
  c2: ["Passed difficult calls to the supervisor on duty."],
  c3: ["Read the help-centre articles to answer customers faster."],
  c4: ["Answered customer emails from a shared Gmail inbox."],
  c5: ["Attended the monthly quality review meeting."],
  c6: ["Languages: English."],
};

const ROLES_EN = ["Customer Support Executive", "Customer Care Officer", "Service Desk Associate", "Client Success Officer", "Call Centre Agent"];
const EMPLOYERS = ["a mobile operator", "a payments company", "an e-commerce marketplace", "a private bank", "an internet service provider", "a ride-sharing app"];
const EDU_EN = ["BBA, North South University", "BSc in Computer Science, Ahsanullah University of Science and Technology", "BA in English, East West University", "MBA, Independent University, Bangladesh"];
const EDU_BN = ["বিবিএ, ঢাকা বিশ্ববিদ্যালয়", "বিএসএস, জাতীয় বিশ্ববিদ্যালয়", "বিএ (অনার্স), চট্টগ্রাম বিশ্ববিদ্যালয়", "এমবিএ, রাজশাহী বিশ্ববিদ্যালয়", "বিবিএ, ব্র্যাক বিশ্ববিদ্যালয়"];

const CIDS: Cid[] = ["c1", "c2", "c3", "c4", "c5", "c6"];

export type EvalResume = { id: string; mixedBangla: boolean; text: string; designed: Record<Cid, boolean> };

/** Deterministic: the same 30 résumés every run. */
export function buildDataset(): EvalResume[] {
  const out: EvalResume[] = [];
  for (let i = 0; i < 30; i += 1) {
    const mixed = i % 3 === 2; // 10 of 30
    const mask = (i * 37 + 11) % 64;
    const designed = Object.fromEntries(CIDS.map((c, k) => [c, Boolean(mask & (1 << k))])) as Record<Cid, boolean>;
    const lines: string[] = [`Candidate ${String(i + 1).padStart(2, "0")}`, "Contact details removed"];
    if (mixed) lines.push("সারসংক্ষেপ (Summary)", "গ্রাহকসেবায় কয়েক বছরের অভিজ্ঞতা। Customer service professional based in Dhaka.");
    else lines.push("Summary", "Customer service professional with several years in consumer-facing support.");
    lines.push(mixed ? "অভিজ্ঞতা (Experience)" : "Experience");
    lines.push(`${ROLES_EN[i % ROLES_EN.length]}, ${EMPLOYERS[i % EMPLOYERS.length]} (${2016 + (i % 5)} to 2026)`);
    CIDS.forEach((c, k) => {
      if (designed[c]) {
        const bn = SUPPORT_BN[c];
        lines.push(mixed && bn && (i + k) % 2 === 0 ? bn[0] : SUPPORT[c][(i + k) % SUPPORT[c].length]);
      } else if ((i + k) % 2 === 0) {
        lines.push(DISTRACT[c][(i + k) % DISTRACT[c].length]);
      }
    });
    lines.push(mixed ? "শিক্ষা (Education)" : "Education");
    lines.push(mixed ? EDU_BN[i % EDU_BN.length] : EDU_EN[i % EDU_EN.length]);
    out.push({ id: `ev${String(i + 1).padStart(2, "0")}`, mixedBangla: mixed, text: lines.join("\n"), designed });
  }
  return out;
}
