import type { Config } from 'tailwindcss';

/**
 * Design tokens wg mockupu "Ekskluzywna galeria obrazów do domu".
 * ground — kremowe tło, surface/raised — powierzchnie, fg — tekst, muted — tekst drugorzędny,
 * line — linie, brass — karmelowy akcent (strong: wersja do tekstu, kontrast AA),
 * espresso — ciemne pasy (hero, CTA, stopka), caramel — akcent kursywy na ciemnym tle.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: { DEFAULT: '1.25rem', md: '2rem', xl: '3rem' }, screens: { '2xl': '1440px' } },
    extend: {
      colors: {
        // Jasna galeria z mockupu: kremowa baza, ciemne pasy espresso, karmelowy akcent
        ground: '#F3ECE3',
        surface: '#EAE1D5',
        raised: '#FBF8F3',
        fg: { DEFAULT: '#1E1914', soft: '#4B4037' },
        muted: '#776A5E',
        line: '#DCD1C3',
        brass: { DEFAULT: '#B08355', strong: '#85602F', dim: '#CDB194' },
        espresso: { DEFAULT: '#211B16', soft: '#2E2620', line: '#43382E' },
        caramel: '#D4AA78',
        oak: '#C8A27A',
        danger: '#A63A2E',
      },
      fontFamily: {
        display: ['"Cormorant Garamond Variable"', 'Georgia', 'serif'],
        sans: ['"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // skala modularna 1.250 (kwarta wielka)
        xs: ['0.8rem', { lineHeight: '1.5' }],
        sm: ['0.889rem', { lineHeight: '1.55' }],
        base: ['1rem', { lineHeight: '1.6' }],
        lg: ['1.25rem', { lineHeight: '1.5' }],
        xl: ['1.563rem', { lineHeight: '1.3' }],
        '2xl': ['1.953rem', { lineHeight: '1.2' }],
        '3xl': ['2.441rem', { lineHeight: '1.12' }],
        '4xl': ['3.052rem', { lineHeight: '1.06' }],
        '5xl': ['3.815rem', { lineHeight: '1.02' }],
        '6xl': ['4.768rem', { lineHeight: '0.98' }],
      },
      letterSpacing: { label: '0.01em', display: '-0.01em', eyebrow: '0.2em' },
      maxWidth: { prose: '62ch' },
      transitionTimingFunction: { gallery: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};

export default config;
