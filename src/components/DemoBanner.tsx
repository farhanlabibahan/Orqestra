import { DemoIsland } from "@/components/DemoIsland";
import { demoSite } from "@/lib/demo-site";

/** Nothing is emailed in the demo: the Super Admin reads every message here. Signs in as Super Admin on the way. */
const MAILBOX = `/api/demo/enter?as=SUPER_ADMIN&to=${encodeURIComponent("/settings?tab=mail")}`;

/** The demo notice (floating pill that opens into details and a "View as" switcher). Renders nothing outside the demo. */
export function DemoBanner({ other, mailbox = true }: { other: { href: string; label: string }; mailbox?: boolean }) {
  if (!demoSite()) return null;
  return <DemoIsland other={other} mailboxHref={mailbox ? MAILBOX : null} />;
}
