// Source text for the eight fixture resumes (Plan Appendix D). Used by the generator and the seed.
// PDFs use plain Latin text (standard Helvetica). Bangla appears in the DOCX files, which store UTF-8.
export type FixtureResume = {
  slug: string;
  format: "pdf" | "docx";
  name: string;
  email: string;
  phone: string;
  /** One paragraph per entry. */
  lines: string[];
  note?: string;
};

export const DEMO_JOB = {
  title: "Customer Support Team Lead",
  department: "Customer Success",
  workMode: "hybrid",
  description:
    "Lead a small support team, handle escalated customer issues, keep help articles current and report weekly on response and resolution times. Customers write in English and Bangla.",
  criteria: [
    { id: "c1", label: "Leads a support team of 5 or more people", must: true },
    { id: "c2", label: "Handles escalated customer issues end to end", must: true },
    { id: "c3", label: "Writes clear help-centre articles", must: false },
    { id: "c4", label: "Uses a ticketing tool such as Zendesk or Freshdesk", must: false },
    { id: "c5", label: "Reports weekly on response and resolution times", must: false },
    { id: "c6", label: "Communicates in English and Bangla", must: true },
  ],
};

export const RESUMES: FixtureResume[] = [
  {
    slug: "01-nusrat-jahan", format: "pdf", name: "Nusrat Jahan", email: "nusrat.jahan@example.com", phone: "+8801711000001",
    lines: [
      "Nusrat Jahan",
      "Dhaka, Bangladesh | nusrat.jahan@example.com | +8801711000001",
      "SUMMARY",
      "Support team lead with seven years in e-commerce customer care.",
      "EXPERIENCE",
      "Support Team Lead, Shopline BD (2021 to 2026)",
      "Led a support team of 8 agents across two shifts.",
      "Handled escalated delivery and refund disputes from first contact to resolution.",
      "Wrote and maintained 60 help-centre articles in English and Bangla.",
      "Ran the team queue in Zendesk and trained new agents on macros and tagging.",
      "Senior Support Agent, Daraz Partner Desk (2019 to 2021)",
      "Answered about 90 tickets a day with a first reply time under 20 minutes.",
      "EDUCATION",
      "BBA, University of Dhaka (2018)",
      "LANGUAGES",
      "Bangla (native), English (fluent)",
    ],
  },
  {
    slug: "02-tanvir-ahmed", format: "docx", name: "Tanvir Ahmed", email: "tanvir.ahmed@example.com", phone: "+8801711000002",
    lines: [
      "Tanvir Ahmed",
      "Chattogram | tanvir.ahmed@example.com | +8801711000002",
      "সারসংক্ষেপ (Summary)",
      "গ্রাহক সেবায় ছয় বছরের অভিজ্ঞতা। Customer care supervisor with a focus on quality.",
      "অভিজ্ঞতা (Experience)",
      "Customer Care Supervisor, Bkash Agent Network (2020 to 2026)",
      "Supervised 6 agents and ran daily briefings.",
      "জটিল অভিযোগ নিজে সমাধান করেছি। Resolved escalated complaints directly with customers.",
      "Prepared a weekly report on response time and resolution time for the manager.",
      "Used Freshdesk for all tickets.",
      "শিক্ষা (Education)",
      "BSS, National University (2017)",
      "ভাষা (Languages)",
      "বাংলা (native), English (good)",
    ],
  },
  {
    slug: "03-sadia-rahman", format: "docx", name: "Sadia Rahman", email: "sadia.rahman@example.com", phone: "+8801711000003",
    lines: [
      "Sadia Rahman",
      "Sylhet | sadia.rahman@example.com | +8801711000003",
      "EXPERIENCE",
      "Customer Support Executive, Pathao (2022 to 2026)",
      "Handled chat and phone tickets for riders and merchants.",
      "Wrote internal guides for common issues.",
      "Used Zendesk daily.",
      "Support Intern, Grameenphone (2021)",
      "Shadowed the escalation team for six months.",
      "EDUCATION",
      "BSc in Computer Science, SUST (2021)",
      "LANGUAGES",
      "English, Bangla, Sylheti",
    ],
  },
  {
    slug: "04-imran-hossain", format: "pdf", name: "Imran Hossain", email: "imran.hossain@example.com", phone: "+8801711000004",
    lines: [
      "Imran Hossain",
      "Khulna | imran.hossain@example.com | +8801711000004",
      "EXPERIENCE",
      "Sales Associate, Aarong Khulna (2018 to 2026)",
      "Helped customers choose products and handled returns at the counter.",
      "Managed a shop floor team of 4 on weekends.",
      "Kept a daily sales log in Excel.",
      "EDUCATION",
      "HSC, Khulna Government College (2016)",
      "LANGUAGES",
      "Bangla (native), basic English",
    ],
  },
  {
    slug: "05-farzana-akter", format: "docx", name: "Farzana Akter", email: "farzana.akter@example.com", phone: "+8801711000005",
    lines: [
      "Farzana Akter",
      "Rajshahi | farzana.akter@example.com | +8801711000005",
      "সারসংক্ষেপ",
      "আমি ব্যাংকিং খাতে গ্রাহক সেবায় কাজ করেছি। I have five years in bank customer service.",
      "Experience",
      "Customer Service Officer, Dutch-Bangla Bank (2021 to 2026)",
      "Handled escalated card and account complaints.",
      "Led a desk of 5 officers during peak hours.",
      "প্রতি সপ্তাহে প্রতিক্রিয়ার সময়ের রিপোর্ট তৈরি করেছি। Prepared weekly response time reports.",
      "Education",
      "MBA, Rajshahi University (2020)",
      "Languages",
      "বাংলা, English",
    ],
  },
  {
    slug: "06-rafiq-islam", format: "docx", name: "Rafiq Islam", email: "rafiq.islam@example.com", phone: "+8801711000006",
    lines: [
      "Rafiq Islam",
      "Dhaka | rafiq.islam@example.com | +8801711000006",
      "Experience",
      "Technical Support Engineer, Brainstation 23 (2019 to 2026)",
      "Resolved escalated technical tickets from enterprise clients.",
      "Wrote the public help-centre and 40 troubleshooting articles.",
      "Used Jira Service Management and Freshdesk.",
      "অনলাইন সাপোর্টে বাংলা ও ইংরেজি দুই ভাষাতেই উত্তর দিয়েছি।",
      "Education",
      "BSc in EEE, BUET (2018)",
    ],
  },
  {
    slug: "07-mehnaz-chowdhury", format: "pdf", name: "Mehnaz Chowdhury", email: "mehnaz.chowdhury@example.com", phone: "+8801711000007",
    lines: [
      "Mehnaz Chowdhury",
      "Dhaka | mehnaz.chowdhury@example.com | +8801711000007",
      "EXPERIENCE",
      "Head of Customer Experience, Chaldal (2017 to 2026)",
      "Built and led a team of 15 support staff and 3 team leads.",
      "Owned the escalation process and personally handled the hardest cases.",
      "Published a weekly dashboard of first response and resolution times.",
      "Chose and rolled out Freshdesk across all channels.",
      "Wrote the support playbook and customer-facing help articles.",
      "EDUCATION",
      "MBA, IBA Dhaka University (2016)",
      "LANGUAGES",
      "Bangla (native), English (professional)",
    ],
  },
  {
    slug: "08-arif-khan-scan", format: "pdf", name: "Arif Khan", email: "arif.khan@example.com", phone: "+8801711000008",
    lines: ["Arif Khan - CV (scanned copy)"],
    note: "Almost no text layer: stands in for a scanned PDF so the low-text notice and the paste path can be shown.",
  },
];
