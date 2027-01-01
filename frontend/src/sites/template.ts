// Start here for your own site: copy this file to a name of your own (such as
// lims.example.org.ts), fill in every field, and build with VITE_SITE set to that name without
// ".ts". The build stops while any field is blank. See docs/your-own-site.md.
import type { SiteDetails } from '../siteDetails.ts'

const site: SiteDetails = {
  // The site's own addresses, main one first, with no slash at the end: ['https://lims.example.org'].
  // The details below are shown only at these (and on your own computer).
  addresses: [],
  // A sentence or two about the site, shown with a shared link.
  description: '',
  // Who runs the site, and decides how personal data there is used (the data controller):
  // 'Example University'.
  operator: '',
  // How they run it, completing "This site is run by Example University, …":
  // 'for its research laboratories'.
  operatorDetail: '',
  // Where to send privacy questions and requests: 'privacy@example.org'.
  contactEmail: '',
  // What happens to email sent there, completing "Email to … is …": 'kept in the
  // laboratory's shared mailbox'.
  emailHandling: '',
  // Who provides that mailbox.
  mailboxProvider: '',
  // How long emails are kept, completing "Emails: …".
  emailsKept: '',
  // What research data the site holds, as a paragraph for the privacy notice (about), and why
  // it's lawful to hold it, as one item in a list (lawfulBasis, with no full stop). Use null
  // instead if there's nothing to say about it.
  researchData: { about: '', lawfulBasis: '' },
  // Where your site's source code is. The AGPL asks you to offer it, so if you've changed the
  // software, link to your own copy.
  sourceUrl: '',
  // Everyone who processes personal data for the site, and what each does, completing
  // "Example Hosting …": { name: 'Example Hosting', role: 'runs the application, in Dublin' }.
  processors: [{ name: '', role: '' }],
  // A sentence on what protects data that leaves your country, or null if none does.
  internationalTransfers: '',
  // A sentence on what your hosts do with records of traffic for their own ends, or null if
  // they do nothing of the kind.
  hostsOwnRecords: '',
  // How many days someone stays signed in: the same as the API's PROTOLIMS_SESSION_DAYS
  // (14 unless you change it).
  sessionDays: 0,
  // The most days a backup can last.
  backupDays: 0,
  // How long your hosts keep their logs, completing "Hosting logs: …".
  logsKept: '',
  // Where people can complain about how personal data is handled: its name (completing "You
  // can also complain to …"), what it is, and its website.
  regulator: { name: '', description: '', url: '' },
  // When your privacy notice last changed: '1 March 2027'.
  privacyUpdated: '',
}

export default site
