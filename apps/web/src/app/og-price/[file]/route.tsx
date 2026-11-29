import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { formatEuro } from '@pokeshop/core';
import { tcgdexPng } from '@pokeshop/core/pack-cards';
import { priceLookup, pricesDate, valueText } from '@/server/price-lookup';

// The share picture of a card's price page (/og-price/<TCGdex id>.png?l=de|en): the card, its
// value and the date of the prices, for link previews in groups and chats. The file-like path
// keeps it outside the language routing, like /og.png.

export const dynamic = 'force-dynamic';

const INK = '#161c33';
const MUTED = '#586079';
const PAPER = '#f5f6f8';
const SLEEVE = '#e2e9f4';
const ACCENT = '#ef5b0c';
const ACCENT_TEXT = '#c2470a';

/** The card picture as a data URL (the renderer can't read WebP, TCGdex has PNG); null on failure. */
async function picture(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok || !res.headers.get('content-type')?.startsWith('image/png')) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return body.length < 4_000_000 ? `data:image/png;base64,${body.toString('base64')}` : null;
  } catch {
    return null;
  }
}

/** The shop's card mark, when the card has no picture. */
const Sleeve = () => (
  <div
    style={{
      width: 300,
      height: 420,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: SLEEVE,
      border: `8px solid ${INK}`,
      borderRadius: 28,
    }}
  >
    <div style={{ width: 96, height: 96, border: `12px solid ${ACCENT}`, borderRadius: 999 }} />
  </div>
);

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const locale = new URL(req.url).searchParams.get('l') === 'de' ? 'de' : 'en';
  const file = decodeURIComponent((await params).file);
  const found = file.endsWith('.png') ? await priceLookup(file.slice(0, -4), locale) : null;
  if (!found) return Response.redirect(new URL(`/og.png?l=${locale}`, req.url), 302);
  const { card, shopFromCents } = found;
  const t = await getTranslations({ locale, namespace: 'Prices' });
  const tf = await getTranslations({ locale, namespace: 'Finishes' });
  const value = valueText(card, locale, (low, high) => t('range', { low, high }));
  const priced = card.printings.filter((p) => p.value !== null);
  const date = pricesDate(card, locale);
  const img = await picture(tcgdexPng(card));
  const nameSize = card.name.length > 26 ? 44 : card.name.length > 16 ? 54 : 66;
  const valueSize = !value ? 40 : value.length > 18 ? 64 : value.length > 10 ? 80 : 104;
  const foot = [
    date && t('ogDate', { date }),
    shopFromCents !== null && t('ogShop', { price: formatEuro(shopFromCents, locale) }),
  ]
    .filter(Boolean)
    .join('  ');

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        background: PAPER,
        padding: '0 64px',
        gap: 64,
        color: INK,
      }}
    >
      <div style={{ width: 400, display: 'flex', justifyContent: 'center' }}>
        {img ? (
          <img src={img} width={392} height={546} style={{ borderRadius: 18 }} alt="" />
        ) : (
          <Sleeve />
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: 546 }}>
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: -0.5 }}>
          <span>Overpriced</span>
          <span style={{ color: MUTED, marginLeft: 8 }}>Cardboard</span>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: nameSize,
            lineHeight: 1.05,
            letterSpacing: -1,
            marginTop: 36,
          }}
        >
          {card.name}
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: MUTED, marginTop: 12 }}>
          {[card.number, card.setName].filter(Boolean).join('  ·  ')}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div
            style={{
              display: 'flex',
              fontSize: valueSize,
              lineHeight: 1,
              letterSpacing: -2,
              color: value ? ACCENT_TEXT : MUTED,
            }}
          >
            {value ?? t('noValue')}
          </div>
          {value && (
            <div style={{ display: 'flex', fontSize: 28, color: MUTED, marginTop: 10 }}>
              {priced.length > 1 ? t('valueByPrinting') : t('value')}
            </div>
          )}
          {priced.length > 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: 18, gap: 4 }}>
              {priced.slice(0, 4).map((p) => (
                <div key={p.kind} style={{ display: 'flex', fontSize: 26 }}>
                  <span style={{ width: 230, color: MUTED }}>{tf(p.finish as never)}</span>
                  <span>{formatEuro(Math.round(p.value! * 100), locale)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 22,
            color: MUTED,
            marginTop: 28,
            paddingTop: 16,
            borderTop: `3px solid ${ACCENT}`,
          }}
        >
          {foot}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' },
    },
  );
}
