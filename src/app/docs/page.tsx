import type { Metadata } from "next";
import DocsExperience from "./DocsExperience";

export const metadata: Metadata = {
  title: "Orqestra · Product & technical brief",
  description: "The live product, technical and team brief for Orqestra.",
};

export default function DocsPage() {
  return <DocsExperience />;
}
