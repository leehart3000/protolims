// protolims.org's details, and its staging site's: used only when the website is built with
// VITE_SITE=protolims.org. Plain data only.
import type { SiteDetails } from '../siteDetails.ts'

const site: SiteDetails = {
  // The site's own addresses. At any other, the pages show none of the details below, so that a
  // copy run by someone else never names the wrong people.
  addresses: ['https://protolims.org', 'https://staging.protolims.org'],
  // The description shown with a shared link.
  description:
    'A prototype laboratory information management system for multi-omics research. This demo is read-only, and shows openly published research data.',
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
  // The privacy notice's section on the research data, and the lawful basis for holding it.
  researchData: {
    about:
      "The records here describe samples from people who took part in cancer research. The data was published openly by the US National Cancer Institute's Genomic Data Commons and Proteomic Data Commons, which had removed names and other identifying details first. The site holds codes in place of names, with details such as sex, age at diagnosis and diagnosis.",
    lawfulBasis: 'showing how the software works with real, openly published research data',
  },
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
  // What protects data that leaves the country.
  internationalTransfers:
    "Where data leaves the country, it's under those providers' published safeguards for international transfers.",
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

export default site
