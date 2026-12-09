import { describe, it } from "vitest";

// Needs a real database (TEST_DATABASE_URL) seeded with the demo hiring data. Skipped otherwise.
describe.skipIf(!process.env.TEST_DATABASE_URL)("rights integration", () => {
  it.todo("anonymises a seeded candidate, removes chunks and files, keeps the application and event counts");
});
