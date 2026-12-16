// Issue #26: how to give the company domain working mailboxes and let Orqestra send mail.
// Orqestra does not run a mail server or change DNS; this card says what to set where.
// It shows whether mail is configured, never the SMTP address or password.

const code = "rounded bg-tint px-1.5 py-0.5 font-mono text-[13px] text-ink";

export function MailSetup({ domain, mailConfigured }: { domain: string | null; mailConfigured: boolean }) {
  const d = domain ?? "yourcompany.com";
  const records: [string, string, string, string][] = [
    ["MX", d, "Your mail provider's mail servers (or mail." + d + " for your own server)", "Delivers mail for the domain"],
    ["A", `mail.${d}`, "The public IP of your own mail server (own server only)", "Points the MX name at the server"],
    ["TXT", d, "v=spf1 include:<your provider> ~all", "SPF: who may send as the domain"],
    ["TXT", `<selector>._domainkey.${d}`, "The DKIM key your provider or server gives you", "DKIM: signs outgoing mail"],
    ["TXT", `_dmarc.${d}`, `v=DMARC1; p=none; rua=mailto:postmaster@${d}`, "DMARC: what receivers do with failures"],
  ];
  return (
    <div className="flex flex-col gap-4 text-[15px] text-ink">
      <p>
        Sending mail: {mailConfigured
          ? <strong className="text-success">configured</strong>
          : <><strong>not configured</strong>, so activation and reset links are shown on screen to copy.</>}
        {" "}Company domain: <span className={code}>{domain ?? "not known yet (add the company website)"}</span>
      </p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>Create the mailboxes (for example <span className={code}>first.last@{d}</span>) with your mail provider (Google Workspace, Microsoft 365, Zoho) or your own mail server. Orqestra suggests these addresses when you issue accounts, but does not create the mailboxes.</li>
        <li>At your domain&rsquo;s DNS host, add the records below. Your provider shows the exact values; DNS changes can take up to a day.</li>
        <li>So Orqestra can email links, set <span className={code}>SMTP_URL</span> in the server&rsquo;s <span className={code}>.env</span>, for example <span className={code}>smtp://user:password@smtp.{d}:587</span>, and restart Orqestra.</li>
      </ol>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">DNS records for company mail</caption>
          <thead className="text-[13px] text-muted"><tr><th className="pb-2 pr-3 font-medium">Type</th><th className="pb-2 pr-3 font-medium">Name</th><th className="pb-2 pr-3 font-medium">Value</th><th className="pb-2 font-medium">Why</th></tr></thead>
          <tbody className="divide-y divide-line">
            {records.map(([type, name, value, why]) => (
              <tr key={type + name}><td className="py-2 pr-3 font-mono">{type}</td><td className="py-2 pr-3 font-mono break-all">{name}</td><td className="py-2 pr-3 font-mono break-all">{value}</td><td className="py-2 text-muted">{why}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
