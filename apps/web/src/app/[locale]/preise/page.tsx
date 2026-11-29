import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatEuro } from '@pokeshop/core';
import { searchPackCards, toCents, topValue } from '@pokeshop/core/pack-cards';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { db } from '@/server/config';
import { pageAlternates } from '@/server/seo';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Prices' });
  const q = (await searchParams).q?.trim();
  return {
    title: { absolute: t('metaTitle') },
    description: t('metaDescription'),
    alternates: pageAlternates('/preise', locale),
    // the page itself is worth finding, its search results aren't
    ...(q ? { robots: { index: false, follow: true } } : {}),
  };
}

const EXAMPLES = {
  en: ['charizard 4/102', 'pikachu 151', 'umbreon vmax', 'mew ex'],
  de: ['glurak 4/102', 'pikachu 151', 'nachtara vmax', 'mew ex'],
} as const;

/**
 * What's my card worth: the app's card search for everyone, every card the price data knows,
 * not only the shop's. A hit leads to the card's price page.
 */
export default async function PriceSearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Prices');
  const q = ((await searchParams).q ?? '').slice(0, 80);
  const results = q.trim()
    ? await searchPackCards(db(), q, { langs: [locale, 'en'], limit: 48 })
    : [];

  return (
    <div className="wrap price-page">
      <header className="price-search">
        <h1>{t('title')}</h1>
        <p className="price-search__lead">{t('lead')}</p>
        <form className="card-search" role="search" method="get">
          <label className="field" htmlFor="ps-q">
            <span>{t('label')}</span>
            <input
              id="ps-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t('placeholder')}
              autoComplete="off"
              autoFocus={!q}
            />
          </label>
          <button className="btn btn--accent" type="submit">
            {t('submit')}
          </button>
        </form>
        {!q.trim() && (
          <p className="muted small">
            {t('examples')}{' '}
            {EXAMPLES[locale].map((e, i) => (
              <span key={e}>
                {i > 0 && ', '}
                <Link href={{ pathname: '/preise', query: { q: e } }}>{e}</Link>
              </span>
            ))}
          </p>
        )}
      </header>

      {q.trim() &&
        (results.length === 0 ? (
          <p className="account-empty">{t('none', { q })}</p>
        ) : (
          <section aria-label={t('count', { count: results.length })}>
            <p className="muted small">{t('count', { count: results.length })}</p>
            <ul className="pack-grid">
              {results.map((c) => {
                const v = toCents(topValue(c));
                return (
                  <li key={c.id}>
                    <Link
                      href={{ pathname: '/preise/[card]', params: { card: c.id } }}
                      className="pack-tile"
                    >
                      <span className="pack-tile__img">
                        {c.image ? (
                          <img
                            src={c.image.small}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            width={245}
                            height={342}
                          />
                        ) : (
                          <span className="pack-tile__none" />
                        )}
                      </span>
                      <span className="pack-tile__name">{c.name}</span>
                      <span className="pack-tile__set muted">
                        {c.setName} · <span className="num">{c.number}</span>
                      </span>
                      <span className="pack-tile__price num">
                        {v !== null ? t('upTo', { price: formatEuro(v, locale) }) : t('noPrice')}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

      <p className="price-app-hint small">
        {t('appHint')} <Link href="/app">{t('appLink')}</Link>
      </p>
    </div>
  );
}
