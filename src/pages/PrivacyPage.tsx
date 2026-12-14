import { useLanguage } from '../context/LanguageContext';

export function PrivacyPage() {
  const { t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-3 pb-6 border-b border-border-hairline">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t.privacy.title}</h1>
        <p className="text-base text-ink-muted leading-relaxed">{t.privacy.intro}</p>
      </header>

      <div className="space-y-5">
        {t.privacy.sections.map((section) => (
          <section
            key={section.heading}
            className="bg-surface border border-border-hairline rounded-xl p-6 space-y-2"
          >
            <h2 className="text-base font-semibold text-ink">{section.heading}</h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
