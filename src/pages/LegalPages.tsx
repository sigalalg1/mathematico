import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { LegalLinks } from '../components/LegalLinks';
import './LegalPages.css';

interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

function LegalDocument({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useTranslation();
  const sections = t(`legal.${kind}.sections`, { returnObjects: true }) as LegalSection[];

  return (
    <PageLayout title={t(`legal.${kind}.title`)} backTo="/account" backLabel={t('legal.backLabel')}>
      <article className="legal-doc">
        <p className="legal-draft-note" role="note">
          {t('legal.draftNote')}
        </p>
        {Array.isArray(sections) &&
          sections.map((section) => (
            <section key={section.title} className="legal-section">
              <h2 className="legal-heading">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.items && (
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        <LegalLinks />
      </article>
    </PageLayout>
  );
}

export function PrivacyPage() {
  return <LegalDocument kind="privacy" />;
}

export function TermsPage() {
  return <LegalDocument kind="terms" />;
}
