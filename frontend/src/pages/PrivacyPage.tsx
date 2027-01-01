import type { ReactNode } from 'react'

import { ExternalLink } from '../components/ExternalLink'
import { PageTitle } from '../components/PageTitle'
import { SITE, siteDetailsApply } from '../site'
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

function Email() {
  return (
    <a href={`mailto:${SITE.contactEmail}`} className={textLink}>
      {SITE.contactEmail}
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

// Shown by a copy of the site whose operators haven't put their own details in site.ts.
function NoNotice() {
  return (
    <div className="mt-6 max-w-3xl space-y-4">
      <p>
        The people who run this copy of ProtoLIMS haven't added their privacy notice yet. Please ask
        them how your personal data is used here.
      </p>
      <p>The authors of ProtoLIMS don't run this site, and don't hold its data.</p>
      <p>
        If you run this site, put your details, and the site's address, in{' '}
        <ExternalLink href={`${SITE.sourceUrl}/blob/main/frontend/src/site.ts`}>
          frontend/src/site.ts
        </ExternalLink>
        .
      </p>
    </div>
  )
}

// The site's privacy notice. What the software keeps is the same everywhere; who runs the site,
// and where it's hosted, come from site.ts.
function Notice() {
  return (
    <>
      <Section title="Who runs this site">
        <p>
          This site is run by {SITE.operator}, {SITE.operatorDetail}. {SITE.operator} decides how
          personal data here is used, and is the data controller. Contact: <Email />.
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

      {SITE.openResearchData && (
        <Section title="The research data here">
          <p>
            The records here describe samples from people who took part in cancer research. The data
            was published openly by the US National Cancer Institute's Genomic Data Commons and
            Proteomic Data Commons, which had removed names and other identifying details first. The
            site holds codes in place of names, with details such as sex, age at diagnosis and
            diagnosis.
          </p>
          <p>
            The site doesn't try to identify anyone, and asks that nobody else does. Each project's
            page says where its data came from. If you have a question about it, email <Email />.
          </p>
        </Section>
      )}

      <Section title="If you email">
        <p>
          Email to <Email /> is {SITE.emailHandling}. It's used only to deal with what you've
          written about.
        </p>
      </Section>

      <Section title="Cookies and your browser">
        <p>
          The site sets only two cookies, both needed for signing in: one lasting 10 minutes while
          ORCID checks who you are, and your session, lasting up to {SITE.sessionDays} days. If you
          choose light or dark mode, that choice is saved in your own browser, not sent to the site.
        </p>
      </Section>

      <Section title="What the hosts record">
        <p>
          Like any website, each request passes through services that keep short-term logs of it.
          Those logs include your IP address, the page asked for, and your browser's description.
        </p>
        <KeptCopies />
        <p>{SITE.hostsOwnRecords}</p>
      </Section>

      <Section title="Why (lawful basis)">
        <p>Legitimate interests, which are:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>running the site and keeping it secure;</li>
          <li>keeping an accurate record of changes to scientific data;</li>
          {SITE.openResearchData && (
            <li>showing how the software works with real, openly published research data;</li>
          )}
          <li>answering emails.</li>
        </ul>
      </Section>

      <Section title="Who processes it for this site">
        <ul className="list-disc space-y-1 pl-6">
          {SITE.processors.map(({ name, role }) => (
            <li key={name}>
              <strong>{name}</strong> {role}.
            </li>
          ))}
        </ul>
        <p>
          ORCID confirms who you are when you sign in, and {SITE.mailboxProvider} provides the
          mailbox for email. Each also uses data under its own privacy policy.
        </p>
        <p>
          Where data leaves the country, it's under those providers' published safeguards for
          international transfers.
        </p>
      </Section>

      <Section title="How long it's kept">
        <ul className="list-disc space-y-1 pl-6">
          <li>Your account details: while you have an account.</li>
          <li>
            Sign-ins in progress: they work for 10 minutes, and are deleted the next time anyone
            signs in.
          </li>
          <li>
            Sessions: until you sign out. Otherwise they stop working after {SITE.sessionDays} days,
            and are deleted the next time anyone signs in.
          </li>
          <li>
            API tokens: until you revoke them. Otherwise they stop working on the date you chose,
            and are deleted the first time anyone signs in more than 30 days after that.
          </li>
          <li>Emails: {SITE.emailsKept}.</li>
          <li>Backups: up to {SITE.backupDays} days.</li>
          <li>Hosting logs: {SITE.logsKept}.</li>
          <li>The audit trail: kept as part of the scientific record.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          <strong>You can object at any time to how your personal data is used here.</strong>
        </p>
        <p>
          You can also ask to see the personal data held about you, have it corrected or deleted, or
          have its use limited while a question about it is settled. Email <Email />. You'll have an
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
          If you're unhappy with how your personal data has been handled, email <Email />. Your
          complaint will be acknowledged within 30 days, looked into, and you'll be told the
          outcome.
        </p>
        <p>
          You can also complain to {SITE.regulator.name}, {SITE.regulator.description}, at{' '}
          <ExternalLink href={SITE.regulator.url}>{SITE.regulator.url}</ExternalLink>.
        </p>
      </Section>

      <Section title="Changes to this notice">
        <p>Changes will be shown here, with the date. Last updated: {SITE.privacyUpdated}.</p>
      </Section>
    </>
  )
}

export default function PrivacyPage() {
  return (
    <>
      <PageTitle>Privacy notice</PageTitle>
      {siteDetailsApply() ? <Notice /> : <NoNotice />}
    </>
  )
}
