// What one ProtoLIMS site says about itself. Each site's own are in a file in sites/, chosen
// when the website is built (see siteBuild.ts). Every field is required: where "none" is a real
// answer, it has to be said, with null.
export interface SiteDetails {
  addresses: string[]
  description: string
  operator: string
  operatorDetail: string
  contactEmail: string
  emailHandling: string
  mailboxProvider: string
  emailsKept: string
  researchData: { about: string; lawfulBasis: string } | null
  sourceUrl: string
  processors: { name: string; role: string }[]
  internationalTransfers: string | null
  hostsOwnRecords: string | null
  sessionDays: number
  backupDays: number
  logsKept: string
  regulator: { name: string; description: string; url: string }
  privacyUpdated: string
}
