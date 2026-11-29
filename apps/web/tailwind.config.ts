import type { Config } from 'tailwindcss';

/**
 * Design tokens "Digital Gallery — ciemna galeria".
 * ground — tło, surface/raised — kolejne poziomy powierzchni, fg — tekst, muted — tekst drugorzędny,
 * line — linie podziału, brass — mosiądz (akcent, światło), danger — błędy.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: { DEFAULT: '1.25rem', md: '2rem', xl: '3rem' }, screens: { '2xl': '1440px' } },
    extend: {
      colors: {
        // Ciemna galeria: ściana w półmroku, obrazy w świetle reflektora
        ground: '#0E0D0C',
        surface: '#171513',
        raised: '#211E1A',
        fg: { DEFAULT: '#F1ECE3', soft: '#CFC8BC' },
        muted: '#9C958A',
        line: '#2E2A26',
        brass: { DEFAULT: '#C9A66B', bright: '#E6CC98', dim: '#7A6440' },
        oak: '#C8A27A',
        danger: '#F08A7E',
      },
      fontFamily: {
        display: ['"Syne Variable"', '"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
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
      letterSpacing: { label: '0.01em', display: '-0.035em' },
      maxWidth: { prose: '62ch' },
      transitionTimingFunction: { gallery: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};

export default config;
