import { formatEuro } from '@pokeshop/core';
import { packCard, toCents, valueRange, type PackCard } from '@pokeshop/core/pack-cards';
import { listCatalog, type CatalogTile } from '@pokeshop/core/storefront';
import type { Locale } from '@/i18n/routing';
import { db } from './config';

// The price page of one card (/prices/<TCGdex id>) and its share picture: the card from the
// app's price data, and the shop's copies of it in any language, printing and condition.

export type PriceLookup = {
  card: PackCard;
  /** The shop's copies in stock, one tile per language × printing (conditions inside). */
  listings: CatalogTile[];
  /** The cheapest of them, cents */
  shopFromCents: number | null;
};

export async function priceLookup(id: string, locale: Locale): Promise<PriceLookup | null> {
  const card = await packCard(db(), id, [locale, 'en']);
  if (!card) return null;
  const { items } = await listCatalog(
    db(),
    { cardRefs: [card.id], sort: 'price_asc', pageSize: 48 },
    locale,
  );
  const prices = items.flatMap((t) =>
    t.variants.filter((v) => v.available > 0).map((v) => v.priceCents),
  );
  return {
    card,
    listings: items,
    shopFromCents: prices.length ? Math.min(...prices) : null,
  };
}

/** "€329.00", or "€0.10 to €0.50" when the printings differ; null without a price. */
export function valueText(
  card: PackCard,
  locale: Locale,
  range: (low: string, high: string) => string,
): string | null {
  const r = valueRange(card);
  if (!r) return null;
  const low = formatEuro(toCents(r.low)!, locale);
  const high = formatEuro(toCents(r.high)!, locale);
  return low === high ? high : range(low, high);
}

/** The price data's date, as people write it: "29 Nov 2026", "29.11.2026". */
export function pricesDate(card: PackCard, locale: Locale): string | null {
  const d = card.pricesUpdated?.slice(0, 10);
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return new Intl.DateTimeFormat(locale === 'de' ? 'de-AT' : 'en-GB', {
    day: 'numeric',
    month: locale === 'de' ? '2-digit' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${d}T00:00:00Z`));
}
