import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

const POLICY_VERSION = 'July 29, 2026';

const CONSENT_TEXT =
  'I confirm that I am the parent or legal guardian of this child and I agree to the collection of my child\'s information as described in the First Savvy Privacy Policy.';

const THIRD_PARTY_SERVICES = [
  {
    service: 'Plaid',
    purpose: 'Financial account connectivity',
    dataShared: 'Adult financial account data only. Child data is never sent to Plaid.',
  },
  {
    service: '[Cloud hosting provider — e.g., AWS]',
    purpose: 'Secure data storage and infrastructure',
    dataShared: 'Encrypted user and child data as described in this policy',
  },
  {
    service: '[Authentication provider, if applicable]',
    purpose: 'Login and account security',
    dataShared: 'Email addresses and hashed passwords for adult accounts',
  },
  {
    service: '[Crash/error reporting tool, if applicable]',
    purpose: 'App stability and debugging',
    dataShared: 'Device and session information; we configure these tools to exclude child personal data',
  },
];

const RETENTION_SCHEDULE = [
  {
    dataType: 'Child profile information (name, birthdate, avatar, email, PIN)',
    period: 'Retained while the child profile is active. Deleted within 30 days of profile deletion.',
  },
  {
    dataType: 'Child activity data (tasks, stars, rewards, trips, calendar assignments)',
    period: 'Retained while the child profile is active. Deleted within 30 days of profile deletion, unless you choose the "Preserve profile" option at deletion (see Section 8).',
  },
  {
    dataType: 'Login audit records for child accounts',
    period: 'Retained for 12 months, then permanently deleted.',
  },
  {
    dataType: 'Parental consent records',
    period: 'Retained for the lifetime of the household account, then deleted within 30 days of account closure.',
  },
  {
    dataType: 'Adult account data',
    period: 'Retained while the account is active. Deleted within 30 days of account deletion.',
  },
];

function Section({ number, title, children }) {
  return (
    <section className="scroll-mt-20">
      <h2 className="text-lg font-semibold text-slate-900 mb-3 flex items-baseline gap-2">
        <span className="text-teal-600 font-bold">{number}.</span>
        {title}
      </h2>
      <div className="text-sm text-slate-600 leading-relaxed space-y-3">
        {children}
      </div>
    </section>
  );
}

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-3xl mx-auto px-4 py-12 md:py-16">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-teal-100 mb-4">
            <Shield className="w-7 h-7 text-teal-600" />
          </div>
          <div className="flex flex-col leading-none items-center mb-3">
            <span className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</span>
            <h1 className="text-[28px] font-bold text-slate-900 tracking-tight">SAVVY</h1>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Privacy Policy</h2>
          <p className="text-sm text-slate-500 mt-2">Last updated: {POLICY_VERSION}</p>
        </div>

        {/* Intro */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 mb-6 shadow-sm">
          <p className="text-sm text-slate-600 leading-relaxed">
            This Privacy Policy describes how First Savvy ("we," "us," or "our") collects, uses, stores, and
            protects information for you and your family, with special protections for children under 13 in
            compliance with the Children's Online Privacy Protection Act (COPPA). By creating an account or
            adding a child profile, you agree to the practices described here.
          </p>
        </div>

        {/* Sections */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-8">
          <Section number="1" title="Information We Collect">
            <p className="font-medium text-slate-700">For adult users (parents and household members)</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Name and display name</li>
              <li>Email address and phone number</li>
              <li>Date of birth</li>
              <li>Profile picture (avatar)</li>
              <li>Financial data you choose to enter, including accounts, transactions, budgets, goals, contacts, calendar events, notes, and documents</li>
              <li>Household and relationship information you provide when inviting or linking family members</li>
              <li>Login and security information, including login attempts and audit log entries</li>
            </ul>
            <p className="font-medium text-slate-700 pt-2">For child profiles (users under 13)</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>First name, last name, and optional display name</li>
              <li>Date of birth</li>
              <li>Gender</li>
              <li>Family role (for example, child, sibling, grandchild)</li>
              <li>Optional email address (used only if you enable email login for the child)</li>
              <li>Profile picture (avatar)</li>
              <li>A login PIN (stored so a parent can view or recover it; the PIN itself is hashed for verification)</li>
              <li>Activity the child generates while using the app, including:
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li>Tasks assigned to and completed by the child</li>
                  <li>Stars awarded and spent</li>
                  <li>Reward redemptions</li>
                  <li>Trip participation and trip star awards</li>
                  <li>Calendar events the child is assigned to</li>
                  <li>Login attempts and audit log entries</li>
                </ul>
              </li>
            </ul>
            <p className="text-slate-500 italic pt-1">
              We do not collect biometric data, voiceprints, facial recognition data, or neural data from any
              user, including children.
            </p>
          </Section>

          <Section number="2" title="How We Use Information">
            <ul className="list-disc pl-5 space-y-1">
              <li>To provide the family finance, task, reward, and calendar features you see in the app</li>
              <li>To let household members you invite share appropriate information with each other</li>
              <li>To let a child log in with a PIN or email and interact with the features you have approved</li>
              <li>To keep an audit history of changes made within your household</li>
              <li>To send you service-related notifications, such as invitations and payment reminders</li>
              <li>To maintain the security and integrity of the app</li>
            </ul>
            <p className="text-slate-500 italic">
              We do not use child data to build advertising profiles, and we do not sell or share child data with
              third parties for advertising or commercial purposes.
            </p>
          </Section>

          <Section number="3" title="Parental Consent">
            <p>
              Before a child profile is created, a parent must read this privacy policy and actively check a
              consent box confirming they are the child's parent or legal guardian and that they agree to the
              collection of the child's information described here. We verify parental identity through the
              requirement that the consenting adult already holds a verified First Savvy account, secured by
              email and password authentication, before they can create a child profile. A parent must provide
              similar consent before enabling PIN-based login or a full user account for a child.
            </p>
            <p>
              The app will not collect a child's information without this verifiable parental consent.
            </p>
            <p>
              We retain a record of each parental consent (including the date and account it was associated with)
              for the duration of the household account, so we can demonstrate compliance if asked.
            </p>
          </Section>

          <Section number="4" title="What Children Can Access">
            <p>
              A child can see and interact only with the features a parent has enabled, such as their tasks,
              rewards, stars, trips, and calendar events. A child does not have access to a parent's financial
              accounts, budgets, contacts, or other sensitive household data unless a parent explicitly grants it.
            </p>
          </Section>

          <Section number="5" title="Third-Party Services">
            <p>
              To operate First Savvy, we share data with a limited set of third-party service providers. We
              require all third parties that handle data to maintain appropriate security and confidentiality
              obligations. We do not authorize any third party to use your or your child's data for their own
              marketing or advertising purposes.
            </p>
            <div className="overflow-x-auto -mx-2">
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-50 text-left text-slate-700">
                    <th className="px-3 py-2 font-semibold border-b border-slate-200">Service</th>
                    <th className="px-3 py-2 font-semibold border-b border-slate-200">Purpose</th>
                    <th className="px-3 py-2 font-semibold border-b border-slate-200">Data Shared</th>
                  </tr>
                </thead>
                <tbody>
                  {THIRD_PARTY_SERVICES.map((row, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-2 font-medium text-slate-700 align-top">{row.service}</td>
                      <td className="px-3 py-2 text-slate-600 align-top">{row.purpose}</td>
                      <td className="px-3 py-2 text-slate-600 align-top">{row.dataShared}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-slate-500 italic text-xs">
              Note to development team: Before launch, replace the bracketed rows above with the actual vendor
              names and confirm whether any of them process child data. If any do, add them to the direct
              parental notice as required by the 2025 COPPA amendments.
            </p>
            <p>
              We do not share any child personal information with third parties except as described in this table
              or as required by law.
            </p>
          </Section>

          <Section number="6" title="Data Storage and Security">
            <p>
              We maintain a written information security program designed to protect the personal information we
              collect, including children's information, against unauthorized access, disclosure, alteration, or
              destruction. Our technical controls include:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>All data is stored in a secure, encrypted database using industry-standard encryption at rest and in transit.</li>
              <li>Each household's data is isolated so only authorized household members can access it.</li>
              <li>Avatars are stored in a protected storage area with access controls.</li>
              <li>Login attempts and audit logs are kept to help protect accounts and track changes.</li>
              <li>The child's login PIN is hashed for verification. A parent can view or reset the PIN at any time.</li>
              <li>Access to production data is restricted to authorized personnel only.</li>
            </ul>
            <p>
              In the event of a data breach that affects your or your child's personal information, we will notify
              affected account holders as required by applicable law.
            </p>
          </Section>

          <Section number="7" title="Data Retention">
            <p>
              We retain personal information only as long as necessary for the purposes described in this policy or
              as required by law. Our retention schedule is:
            </p>
            <div className="overflow-x-auto -mx-2">
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-50 text-left text-slate-700">
                    <th className="px-3 py-2 font-semibold border-b border-slate-200">Data Type</th>
                    <th className="px-3 py-2 font-semibold border-b border-slate-200">Retention Period</th>
                  </tr>
                </thead>
                <tbody>
                  {RETENTION_SCHEDULE.map((row, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-2 font-medium text-slate-700 align-top">{row.dataType}</td>
                      <td className="px-3 py-2 text-slate-600 align-top">{row.period}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-slate-500 italic">
              We do not retain child personal information longer than is reasonably necessary to fulfill the
              purpose for which it was collected.
            </p>
          </Section>

          <Section number="8" title="Your Rights and Your Child's Rights">
            <p className="font-medium text-slate-700">As a parent, you can:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Review the information stored for your child at any time in the child's profile and settings</li>
              <li>Correct inaccurate information by editing the child's profile</li>
              <li>Delete a child profile and choose how the related data is handled</li>
              <li>Revoke consent for continued data collection by deleting the child profile</li>
              <li>Request a copy of your or your child's data by contacting us at the address in Section 12</li>
            </ul>
            <p className="font-medium text-slate-700 pt-2">Deleting a child profile</p>
            <p>When you delete a child profile, you will choose one of two options:</p>
            <div className="space-y-3">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="font-medium text-slate-800 text-sm">Option 1 — Completely wipe all data (recommended)</p>
                <p className="mt-1">
                  The child profile and everything tied to it is permanently removed. This includes the child's
                  name, birthdate, email, PIN, avatar, tasks, task completions, stars, reward redemptions,
                  allowances, child transactions, trip participation, trip star awards, task assignments, calendar
                  event assignments, the child's login account (if one was created), and login audit records. This
                  action cannot be undone.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="font-medium text-slate-800 text-sm">Option 2 — Preserve profile but remove personal data</p>
                <p className="mt-1">
                  The child's name, birthdate, email, PIN, and avatar are permanently removed and replaced with a
                  generic label. Shared records the child was part of (such as calendar events) remain so they do
                  not break, but they no longer identify the child. The child can no longer log in. This option is
                  useful if you want to keep a record that a child existed in the household without keeping the
                  child's personal details.
                </p>
              </div>
            </div>
            <p>In both cases, deletion is processed within 30 days of your request.</p>
          </Section>

          <Section number="9" title="Children's First-Login Notice">
            <p>
              The first time a child logs in, they see a short, friendly notice explaining that a parent manages
              their information and that they can ask a parent if they have questions. The child can view this
              notice again at any time from their profile.
            </p>
          </Section>

          <Section number="10" title="Information Sharing">
            <p>
              We do not sell or rent your or your child's personal information to any third party. Beyond the
              service providers described in Section 5, we share information only:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>With household members you have explicitly invited and who have access rights you granted</li>
              <li>When required by law, court order, or legal process</li>
              <li>To protect the rights, property, or safety of our users or others</li>
            </ul>
          </Section>

          <Section number="11" title="Changes to This Policy">
            <p>
              We may update this policy from time to time. When we do, the "Last updated" date at the top will
              change. For significant changes affecting child data practices — including changes to third-party
              data sharing — we will notify parents within the app and, where required by COPPA, obtain fresh
              consent before the change takes effect.
            </p>
            <p>
              If First Savvy is ever acquired, merged, or discontinued, we will notify you before your or your
              child's data is transferred to or deleted by a successor. You will have the option to delete your
              data before any transfer occurs.
            </p>
          </Section>

          <Section number="12" title="Contact">
            <p>
              If you have questions about this policy, want to review your child's data, want to request a copy of
              your data, or want to request deletion of data, contact us at:
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 not-prose">
              <p className="text-sm font-medium text-slate-800">Andrew Peterson at First Savvy, LLC</p>
              <p className="text-sm text-slate-600">Eagle, Idaho</p>
              <p className="text-sm text-slate-600 mt-1">(808) 990-0551</p>
              <p className="text-sm text-slate-600">
                <a href="mailto:andrew@heoverme.com" className="text-teal-600 hover:underline">andrew@heoverme.com</a>
              </p>
            </div>
            <p>We will respond to verifiable requests within 30 days.</p>
          </Section>
        </div>

        {/* Compliance footer */}
        <div className="mt-6 text-center">
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl mx-auto">
            This policy is intended to comply with the Children's Online Privacy Protection Act (COPPA), the FTC's
            2025 COPPA Rule amendments (effective April 22, 2026), the California Consumer Privacy Act (CCPA/CPRA),
            and applicable state privacy laws.
          </p>
        </div>

        {/* Back to login */}
        <div className="text-center mt-8">
          <Button variant="outline" onClick={() => window.history.back()}>
            Back
          </Button>
        </div>
      </div>
    </div>
  );
}

export { POLICY_VERSION, CONSENT_TEXT };
