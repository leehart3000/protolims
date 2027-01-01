import type { ReactNode } from 'react'

import { ExternalLink } from '../components/ExternalLink'
import { PageTitle } from '../components/PageTitle'
import { siteDetails, SOFTWARE_REPO } from '../site'
import type { SiteDetails } from '../siteDetails'
import { textLink } from '../styles'
import { useMe } from '../useMe'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 max-w-3xl">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

function Email({ address }: { address: string }) {
  return (
    <a href={`mailto:${address}`} className={textLink}>
      {address}
    </a>
  )
}

// Cloudflare keeps answers only while a site is public and read-only (see the Worker), so this
// is said only then.
function KeptCopies() {
  const { data: me } = useMe()
  if (!me?.public_read || !me.read_only) {
    return null
  }
  return (
    <p>
      While this site is public and read-only, Cloudflare also keeps copies of its public pages'
      data for up to an hour, to answer faster. They hold only what anyone can see here.
    </p>
  )
}

// Shown by a copy of the site built without its operators' own details.
function NoNotice() {
  return (
    <div className="mt-6 max-w-3xl space-y-4">
      <p>
        The people who run this copy of ProtoLIMS haven't added their privacy notice yet. Please ask
        them how your personal data is used here.
      </p>
      <p>The authors of ProtoLIMS don't run this site, and don't hold its data.</p>
      <p>
        If you run this site, follow{' '}
        <ExternalLink href={`${SOFTWARE_REPO}/blob/main/docs/your-own-site.md`}>
          the guide to running your own site
        </ExternalLink>{' '}
        to add your details.
      </p>
    </div>
  )
}

// The site's privacy notice. What the software keeps is the same everywhere; who runs the site,
// and where it's hosted, come from its details.
function Notice({ site }: { site: SiteDetails }) {
  const email = <Email address={site.contactEmail} />
  return (
    <>
      <Section title="Who runs this site">
        <p>
          This site is run by {site.operator}, {site.operatorDetail}. {site.operator} decides how
          personal data here is used, and is the data controller. Contact: {email}.
        </p>
      </Section>

      <Section title="What the site doesn't do">
        <p>
          There are no adverts, no analytics or tracking scripts, and nothing is sold or shared for
          marketing. You don't need to sign in to read whatever this site makes public.
        </p>
      </Section>

      <Section title="If you sign in with ORCID">
        <p>
          Signing in is for people given a role here, to add or change records. The site then keeps:
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            your <strong>ORCID iD</strong>, and your <strong>name</strong> as your ORCID record
            shares it (updated each time you sign in);
          </li>
          <li>
            <strong>when you first and last signed in</strong>;
          </li>
          <li>
            a record of each <strong>signed-in browser</strong> (only a scrambled copy of its
            cookie), until you sign out, or for a while after it expires (see "How long it's kept");
          </li>
          <li>
            any <strong>roles</strong> you're given on projects or studies, and any{' '}
            <strong>API tokens</strong> you make (their name and dates; only a scrambled copy of the
            token itself).
          </li>
        </ul>
        <p>
          An administrator may also add your ORCID iD to a project or study before you've signed in.
        </p>
        <p>
          <strong>Changes you make</strong> (to records, roles or tokens) are recorded with your
          ORCID iD and the time, in an audit trail. This is part of the scientific record of where
          the data came from.
        </p>
        <p>
          Anyone who can see a record can also see the ORCID iD of whoever added it, through the
          site's API.
        </p>
      </Section>

      {site.researchData && (
        <Section title="The research data here">
          <p>{site.researchData.about}</p>
          <p>
            The site doesn't try to identify anyone, and asks that nobody else does. Each project's
            page says where its data came from. If you have a question about it, email {email}.
          </p>
        </Section>
      )}

      <Section title="If you email">
        <p>
          Email to {email} is {site.emailHandling}. It's used only to deal with what you've written
          about.
        </p>
      </Section>

      <Section title="Cookies and your browser">
        <p>
          The site sets only two cookies, both needed for signing in: one lasting 10 minutes while
          ORCID checks who you are, and your session, lasting up to {site.sessionDays} days. If you
          choose light or dark mode, that choice is saved in your own browser, not sent to the site.
        </p>
      </Section>

      <Section title="What the hosts record">
        <p>
          Like any website, each request passes through services that keep short-term logs of it.
          Those logs include your IP address, the page asked for, and your browser's description.
        </p>
        <KeptCopies />
        {site.hostsOwnRecords && <p>{site.hostsOwnRecords}</p>}
      </Section>

      <Section title="Why (lawful basis)">
        <p>Legitimate interests, which are:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>running the site and keeping it secure;</li>
          <li>keeping an accurate record of changes to scientific data;</li>
          {site.researchData && <li>{site.researchData.lawfulBasis};</li>}
          <li>answering emails.</li>
        </ul>
      </Section>

      <Section title="Who processes it for this site">
        <ul className="list-disc space-y-1 pl-6">
          {site.processors.map(({ name, role }) => (
            <li key={name}>
              <strong>{name}</strong> {role}.
            </li>
          ))}
        </ul>
        <p>
          ORCID confirms who you are when you sign in, and {site.mailboxProvider} provides the
          mailbox for email. Each also uses data under its own privacy policy.
        </p>
        {site.internationalTransfers && <p>{site.internationalTransfers}</p>}
      </Section>

      <Section title="How long it's kept">
        <ul className="list-disc space-y-1 pl-6">
          <li>Your account details: while you have an account.</li>
          <li>
            Sign-ins in progress: they work for 10 minutes, and are deleted the next time anyone
            signs in.
          </li>
          <li>
            Sessions: until you sign out. Otherwise they stop working after {site.sessionDays} days,
            and are deleted the next time anyone signs in.
          </li>
          <li>
            API tokens: until you revoke them. Otherwise they stop working on the date you chose,
            and are deleted the first time anyone signs in more than 30 days after that.
          </li>
          <li>Emails: {site.emailsKept}.</li>
          <li>Backups: up to {site.backupDays} days.</li>
          <li>Hosting logs: {site.logsKept}.</li>
          <li>The audit trail: kept as part of the scientific record.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          <strong>You can object at any time to how your personal data is used here.</strong>
        </p>
        <p>
          You can also ask to see the personal data held about you, have it corrected or deleted, or
          have its use limited while a question about it is settled. Email {email}. You'll have an
          answer within a month.
        </p>
        <p>
          If you have signed in, your name stays attached to the changes you made, as part of the
          record. Your account and roles can be removed, and your name taken out where that doesn't
          break the record.
        </p>
      </Section>

      <Section title="Complaints">
        <p>
          If you're unhappy with how your personal data has been handled, email {email}. Your
          complaint will be acknowledged within 30 days, looked into, and you'll be told the
          outcome.
        </p>
        <p>
          You can also complain to {site.regulator.name}, {site.regulator.description}, at{' '}
          <ExternalLink href={site.regulator.url}>{site.regulator.url}</ExternalLink>.
        </p>
      </Section>

      <Section title="Changes to this notice">
        <p>Changes will be shown here, with the date. Last updated: {site.privacyUpdated}.</p>
      </Section>
    </>
  )
}

export default function PrivacyPage() {
  const site = siteDetails()
  return (
    <>
      <PageTitle>Privacy notice</PageTitle>
      {site ? <Notice site={site} /> : <NoNotice />}
    </>
  )
}
