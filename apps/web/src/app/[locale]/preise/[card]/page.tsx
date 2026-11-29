import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatEuro } from '@pokeshop/core';
import { cardHistory, historyLine } from '@pokeshop/core/pack-cards';
import { getPathname, Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { config, db } from '@/server/config';
import { pageAlternates } from '@/server/seo';
import { priceLookup, pricesDate, valueText } from '@/server/price-lookup';
import { PriceChart } from '@/components/account/PriceChart';
import { CardTile } from '@/components/CardTile';
import { CopyLink } from '@/components/CopyLink';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: Locale; card: string }> };

const href = (card: string) => ({ pathname: '/preise/[card]' as const, params: { card } });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, card: raw } = await params;
  const t = await getTranslations({ locale, namespace: 'Prices' });
  const tm = await getTranslations({ locale, namespace: 'Meta' });
  const tf = await getTranslations({ locale, namespace: 'Finishes' });
  const found = await priceLookup(decodeURIComponent(raw), locale);
  if (!found) return { title: t('metaTitle'), robots: { index: false } };
  const { card, shopFromCents } = found;
  const names = { name: card.name, number: card.number, set: card.setName ?? card.setId ?? '' };
  const value = valueText(card, locale, (low, high) => t('range', { low, high }));
  const date = pricesDate(card, locale);
  // What a link preview in a group or chat shows: the price in the title, the printings below.
  const title = value ? t('ogTitle', { ...names, price: value }) : t('pageTitle', names);
  const list = card.printings
    .filter((p) => p.value !== null)
    .map((p) => `${tf(p.finish as never)} ${formatEuro(Math.round(p.value! * 100), locale)}`)
    .join(', ');
  const description = [
    list && t('ogValues', { list }),
    date && t('ogDate', { date }),
    shopFromCents !== null && t('ogShop', { price: formatEuro(shopFromCents, locale) }),
  ]
    .filter(Boolean)
    .join(' ');
  const url = getPathname({ href: href(card.id), locale });
  // the picture changes with the prices: a new address each day, so previews don't go stale
  const image = `/og-price/${encodeURIComponent(card.id)}.png?l=${locale}&v=${card.pricesUpdated?.slice(0, 10) ?? '0'}`;
  return {
    title: t('pageTitle', names),
    description: description || t('metaDescription'),
    alternates: pageAlternates(href(card.id), locale),
    openGraph: {
      siteName: tm('siteName'),
      locale: locale === 'de' ? 'de_AT' : 'en_GB',
      type: 'website',
      url,
      title,
      description: description || t('metaDescription'),
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, images: [image] },
  };
}

/**
 * One card's prices for everyone, to answer "what's my card worth?": every printing from
 * Cardmarket and TCGplayer, the price history, and the shop's copies of the card below.
 */
export default async function PricePage({ params }: Props) {
  const { locale, card: raw } = await params;
  setRequestLocale(locale);
  const id = decodeURIComponent(raw);
  const [found, history] = await Promise.all([priceLookup(id, locale), cardHistory(db(), id)]);
  if (!found) notFound();
  const { card, listings } = found;
  const t = await getTranslations('Prices');
  const tp = await getTranslations('Portal');
  const tf = await getTranslations('Finishes');

  const value = valueText(card, locale, (low, high) => t('range', { low, high }));
  const priced = card.printings.filter((p) => p.value !== null);
  const date = pricesDate(card, locale);
  const main = card.printings.find((p) => p.value !== null) ?? card.printings[0];
  const hasNormal = card.printings.some((p) => p.kind === 'normal');
  const line = history && main ? historyLine(history, main.kind, hasNormal) : null;
  const hasPsa = Object.values(card.graded).some((g) => g.psa10 || g.psa9 || g.psa8);
  const otherNames = Object.entries(card.names).filter(
    ([l, n]) => l !== card.lang && n !== card.name,
  );
  const eur = (v: number | null) => (v === null ? '–' : formatEuro(Math.round(v * 100), locale));
  const usd = (v: number | null) =>
    v === null
      ? '–'
      : new Intl.NumberFormat(locale === 'de' ? 'de-AT' : 'en-US', {
          style: 'currency',
          currency: 'USD',
        }).format(v);
  const url = `${config.baseUrl}${getPathname({ href: href(card.id), locale })}`;

  return (
    <div className="wrap price-page">
      <p className="small breadcrumb">
        <Link href="/preise">← {t('back')}</Link>
      </p>
      <div className="card-detail price-card">
        <div className="card-detail__img">
          {card.image ? (
            <img
              src={card.image.large}
              alt={`${card.name} ${card.number}`}
              width={600}
              height={825}
              fetchPriority="high"
            />
          ) : (
            <div className="pack-tile__none" />
          )}
        </div>
        <div className="card-detail__info">
          <h1 className="price-card__name">{card.name}</h1>
          <p className="card-detail__meta">
            {card.setName} · <span className="num">{card.number}</span>
            {card.releaseDate && <> · {card.releaseDate.slice(0, 4)}</>}
            {card.rarity && <> · {card.rarity}</>}
          </p>
          {otherNames.length > 0 && (
            <p className="muted small">
              {otherNames.map(([l, n]) => `${n} (${l.toUpperCase()})`).join(' · ')}
            </p>
          )}

          <p className="price-card__value">
            {value ? (
              <>
                <span className="num">{value}</span>
                <span className="price-card__label">
                  {priced.length > 1 ? t('valueByPrinting') : t('value')}
                </span>
              </>
            ) : (
              <span className="price-card__label">{t('noValue')}</span>
            )}
          </p>
          {card.priceCheck && (
            <p className="notice notice--warn">{tp(`card.check.${card.priceCheck.status}`)}</p>
          )}

          <div className="table-scroll">
            <table className="price-table">
              <caption className="visually-hidden">{tp('card.pricesCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{tp('card.printing')}</th>
                  <th scope="col">{tp('card.trend')}</th>
                  <th scope="col">{tp('card.avg30')}</th>
                  <th scope="col">{tp('card.low')}</th>
                  <th scope="col">TCGplayer</th>
                </tr>
              </thead>
              <tbody>
                {card.printings.map((p) => (
                  <tr key={p.kind}>
                    <th scope="row">{tf(p.finish as never)}</th>
                    <td className="num">{eur(p.eur)}</td>
                    <td className="num">{eur(p.eur30)}</td>
                    <td className="num">{eur(p.eurLow)}</td>
                    <td className="num">
                      {usd(p.usd)}
                      {p.usdEur !== null && <span className="muted small"> ≈ {eur(p.usdEur)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {line && history && main && (
            <PriceChart
              dates={history.dates}
              values={line.values}
              locale={locale}
              label={tp('card.history', {
                printing: tf(main.finish as never),
                source: line.source === 'cardmarket' ? 'Cardmarket' : 'TCGplayer',
              })}
            />
          )}
          {hasPsa && (
            <p className="small muted">
              {t('psa')} <Link href="/app">{t('appLink')}</Link>
            </p>
          )}
          <p className="small muted">{t('source', { date: date ?? '–' })}</p>
          <p className="price-card__actions">
            <CopyLink url={url} label={t('copy')} done={t('copied')} />
            <Link
              href={{ pathname: '/konto/karten/[card]', params: { card: card.id } }}
              className="btn btn--quiet btn--small"
              rel="nofollow"
            >
              {t('collection')}
            </Link>
          </p>
        </div>
      </div>

      <section className="section price-shop" aria-labelledby="shop-title">
        <h2 id="shop-title" className="section__head">
          {t('shopTitle')}
        </h2>
        {listings.length > 0 ? (
          <>
            <p className="muted">{t('shopText')}</p>
            <ul className="card-grid card-grid--four">
              {listings.map((c) => (
                <CardTile key={c.id} card={c} locale={locale} />
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">
            {t('shopNone')} <Link href="/karten">{t('shopAll')}</Link>
          </p>
        )}
      </section>

      <section className="price-app" aria-labelledby="app-title">
        <h2 id="app-title">{t('appTitle')}</h2>
        <p>{t('appText')}</p>
        <Link href="/app" className="btn btn--accent">
          {t('appLink')}
        </Link>
      </section>
    </div>
  );
}
