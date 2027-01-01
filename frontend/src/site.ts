// Who runs this ProtoLIMS site, and where it's hosted, for its About and Privacy pages. These
// are protolims.org's; anyone running ProtoLIMS elsewhere sets their own here (the pages'
// wording otherwise fits any site).
export const SITE = {
  // The site's own addresses. At any other, the pages show none of the details below, so that a
  // copy run by someone else never names the wrong people.
  addresses: ['https://protolims.org', 'https://staging.protolims.org'],
  // Who runs the site, and decides how personal data here is used (the data controller).
  operator: 'Lee Hart',
  // How they run it, completing "This site is run by Lee Hart, …".
  operatorDetail: 'personally, as a non-commercial project in the UK',
  // Where to send privacy questions and requests.
  contactEmail: 'privacy@protolims.org',
  // What happens to email sent there, completing "Email to … is …", who provides the mailbox,
  // and how long emails are kept.
  emailHandling: 'forwarded to a Gmail mailbox, so Cloudflare and Google handle it too',
  mailboxProvider: 'Google',
  emailsKept: 'up to a year after the matter is settled',
  // Whether to show the privacy notice's section on the research data, which says it is cancer
  // research data published by the US National Cancer Institute's data commons. Set false for
  // any other data.
  openResearchData: true,
  // Where the site's source code is (the AGPL asks for it to be offered).
  sourceUrl: 'https://github.com/leehart3000/protolims',
  // Who processes personal data for the site, and what for.
  processors: [
    { name: 'Cloudflare', role: 'serves the website, from its global network, and forwards email' },
    { name: 'Google Cloud', role: 'runs the application and keeps backups, in London' },
    { name: 'Neon', role: 'hosts the database, on AWS in London' },
    {
      name: 'GitHub',
      role: 'runs the nightly backup check, in the US; the backup copy used there is deleted when the check ends',
    },
  ],
  // What the hosts do with records of traffic for their own ends.
  hostsOwnRecords:
    'Cloudflare also keeps some records of traffic for its own purposes, such as protecting its network, under its own privacy policy.',
  // How long someone stays signed in. It must match the API's PROTOLIMS_SESSION_DAYS.
  sessionDays: 14,
  // How long backups can last: the bucket deletes them after 30 days, then keeps deleted files for
  // another 7 in case of mistakes (its "soft delete").
  backupDays: 37,
  // How long the hosts' own logs are kept.
  logsKept: "for the providers' standard periods; Google Cloud keeps its logs for 30 days",
  // Where to complain about how personal data is handled.
  regulator: {
    name: 'the Information Commission (ICO)',
    description: "the UK's data protection regulator",
    url: 'https://ico.org.uk',
  },
  // When the privacy notice last changed.
  privacyUpdated: '1 January 2027',
}

// Whether the details above are about the site at this address: one of its own, or a
// developer's own machine.
export function siteDetailsApply(address: string = window.location.href): boolean {
  const { origin, hostname } = new URL(address)
  return SITE.addresses.includes(origin) || hostname === 'localhost' || hostname === '127.0.0.1'
}
