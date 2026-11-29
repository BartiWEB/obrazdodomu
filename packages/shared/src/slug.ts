const PL_MAP: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};

/**
 * Przyjazny dla SEO slug: małe litery, polskie znaki transliterowane, myślniki.
 * "Złoty Zachód Słońca nad Bieszczadami" -> "zloty-zachod-slonca-nad-bieszczadami"
 */
export function slugify(input: string, maxLength = 80): string {
  const slug = input
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (ch) => PL_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  return slug || 'n-a';
}
