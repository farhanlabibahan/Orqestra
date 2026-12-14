import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { DraftForm } from "./draft-form";

export const instant = false;

export default function Page() {
  return <div className="grid gap-5">
    <PageHeader title="Agent Studio" />
    <Card><DraftForm /></Card>
  </div>;
}
