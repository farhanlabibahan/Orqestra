"use server";
import { createFeedLink } from "@/server/ics-feed";

export async function createFeedLinkAction(): Promise<{ link: string }> {
  return createFeedLink();
}
