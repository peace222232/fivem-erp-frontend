import { Link } from 'react-router-dom';
import BrandMark from '@/components/BrandMark';

// Public page (no login). Google asks for a privacy policy link before the backup app can be published.
const SECTIONS = [
  {
    title: 'Who we are',
    body: [
      'FIVEM ERP is the private business system of FIVEM Shipping Agency Pvt. Ltd. It is used only by our own staff, who log in with accounts made by our administrator. It is not offered to the public.',
    ],
  },
  {
    title: 'What the system keeps',
    body: [
      'The shipping records our staff enter: bookings, containers, delivery orders, bills of lading, invoices, payments, and the details of our clients, agents, ports and vessels.',
      'The name, email address and role of each staff login. Passwords are stored only in scrambled (hashed) form and cannot be read by anyone.',
    ],
  },
  {
    title: 'Google Drive',
    body: [
      'FIVEM ERP uses Google Drive only to keep backup copies of its own database in the company Google account. It asks Google only for the "drive.file" permission, which lets it see and manage the backup files it creates itself, and nothing else in the Drive.',
      'FIVEM ERP does not read, change or share any other files, emails or Google data. Google user data is not sold, not shared with anyone, and not used for advertising or for training any AI model.',
    ],
  },
  {
    title: 'Who can see the data',
    body: [
      'Only our logged-in staff, each limited by their role. Backups can be opened and restored only by our administrator. We do not share the data with anyone except where the law requires it.',
    ],
  },
  {
    title: 'Keeping and removing data',
    body: [
      'Records are kept as long as our business and the law need them. Backup copies are kept for 30 days, plus one copy a month for 12 months; older copies are deleted automatically. Access to Google Drive can be removed at any time from the Google account settings (Security → Third-party connections).',
    ],
  },
  {
    title: 'Contact',
    body: ['For any question about this notice or the data we keep, contact FIVEM Shipping Agency Pvt. Ltd.'],
  },
];

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <BrandMark />
        <h1 className="mt-8 font-display text-3xl font-light text-foreground sm:text-4xl">Privacy notice</h1>
        <p className="mt-2 text-sm text-muted-foreground">FIVEM ERP · last updated 16 December 2026</p>
        <div className="mt-8 space-y-7">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold text-foreground">{s.title}</h2>
              {s.body.map((p) => (
                <p key={p.slice(0, 30)} className="mt-2 text-sm leading-relaxed text-muted-foreground">{p}</p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-10 border-t pt-6 text-sm">
          <Link to="/login" className="font-medium text-link underline-offset-4 hover:underline">Staff login</Link>
        </div>
      </div>
    </div>
  );
}
