import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { cartCount } from '@pokeshop/core/cart';
import { getLocale } from 'next-intl/server';
import { getPathname, Link } from '@/i18n/navigation';
import { db } from '@/server/config';
import { currentCartId } from '@/server/cart';
import { currentAccount } from '@/server/account';
import { LanguageSwitch } from './LanguageSwitch';
import { SearchPopup } from './SearchPopup';
import { ThemeToggle } from './ThemeToggle';

export async function SiteHeader({ active }: { active?: 'cards' | 'sets' | 'prices' | 'app' }) {
  const t = await getTranslations('Nav');
  const locale = (await getLocale()) as 'de' | 'en';
  // Reading the cookie makes every page dynamic, which the shop pages are anyway.
  const cartId = await currentCartId();
  const count = cartId ? await cartCount(db(), cartId) : 0;
  const account = await currentAccount();
  return (
    <header className="site-header">
      <a className="skip" href="#main">
        {t('skip')}
      </a>
      <div className="wrap site-header__row">
        <Link href="/" className="logo">
          Overpriced <span>Cardboard</span>
        </Link>
        <nav className="site-nav" aria-label="Shop">
          <Link href="/karten" aria-current={active === 'cards' ? 'page' : undefined}>
            {t('cards')}
          </Link>
          <Link href="/sets" aria-current={active === 'sets' ? 'page' : undefined}>
            {t('sets')}
          </Link>
          <Link href="/preise" aria-current={active === 'prices' ? 'page' : undefined}>
            {t('prices')}
          </Link>
          <Link href="/app" aria-current={active === 'app' ? 'page' : undefined}>
            {t('app')}
          </Link>
          {/* events are only in the footer for now */}
          <Link href="/gutscheine">{t('vouchers')}</Link>
        </nav>
        <SearchPopup
          action={getPathname({ href: '/karten', locale })}
          label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          button={t('searchButton')}
          open={t('searchOpen')}
          close={t('searchClose')}
        />
        <ThemeToggle label={t('theme')} />
        <Suspense fallback={<span className="lang-switch">{t('switchLanguage')}</span>}>
          <LanguageSwitch label={t('switchLanguage')} title={t('switchLanguageLabel')} />
        </Suspense>
        <Link
          href={account ? '/konto' : '/anmelden'}
          className="account-link"
          aria-label={account ? `${t('account')}: ${account.email}` : t('login')}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <circle cx="12" cy="8.2" r="3.7" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M4.6 20c.9-3.7 3.9-5.8 7.4-5.8s6.5 2.1 7.4 5.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="account-link__label">{account ? t('account') : t('login')}</span>
        </Link>
        <Link href="/warenkorb" className="cart-link" aria-label={t('cartCount', { count })}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <path
              d="M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6.2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="9.5" cy="19.5" r="1.4" fill="currentColor" />
            <circle cx="17" cy="19.5" r="1.4" fill="currentColor" />
          </svg>
          <span className="cart-link__label">{t('cart')}</span>
          {count > 0 && <span className="cart-link__count">{count}</span>}
        </Link>
      </div>
    </header>
  );
}
