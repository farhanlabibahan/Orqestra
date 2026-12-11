import { EVALUATE_PROMPT_VERSION } from "./evaluate-v1";

export const DRAFT_CRITERIA_PROMPT_VERSION = "draft-criteria-v1";

export const DRAFT_CRITERIA_SYSTEM_PROMPT = `From the job title and description, write 4 to 8 hiring criteria that describe work the person will do or has done (skills, experience, outputs). Each is one short sentence a reviewer can confirm from a resume. Mark must=true only for what the job cannot be done without. Never include personal characteristics, age, gender, religion, nationality, marital status, looks, or the name or tier of a school.

The user message is JSON with jobTitle and description. Reply with JSON only: {criteria:[{label, must}]}.`;

// Re-exported so callers can import every prompt version from one place.
export { EVALUATE_PROMPT_VERSION };
