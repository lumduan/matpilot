'use client';

import Link from 'next/link';
import { useContext, type ComponentProps } from 'react';
import { BuiltLocale } from '@/hooks/builtLocale';
import { useLocale } from '@/hooks/useLocale';
import { addressIn } from '@/lib/i18n/addresses';
import { DEFAULT_LOCALE } from '@/lib/i18n/locales';

type LinkProps = Omit<ComponentProps<typeof Link>, 'href'> & { readonly href: string };

/**
 * A link to another of the site's pages. On a page built in Thai (`/th/…`, ADR 0048) it goes to the
 * other page's Thai address, where it has one; everywhere else it is `next/link` as it is.
 */
export function PageLink(props: LinkProps) {
  return useContext(BuiltLocale) === DEFAULT_LOCALE ? <Link {...props} /> : <OwnLink {...props} />;
}

/** On a page built in another language: a reader who chose English goes on to the English pages. */
function OwnLink({ href, ...rest }: LinkProps) {
  const { locale } = useLocale();
  return <Link {...rest} href={addressIn(locale, href)} />;
}
