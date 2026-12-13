"use client";
import { useEffect } from "react";
import { markTeamSeen } from "@/app/(app)/leave/actions";

/** Records that the manager has now seen the waiting requests, once the page has rendered. */
export function MarkSeen() {
  useEffect(() => {
    const t = setTimeout(() => void markTeamSeen(), 1500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
