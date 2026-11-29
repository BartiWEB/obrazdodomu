import type { Config } from 'tailwindcss';

/**
 * Design tokens "Digital Gallery".
 * paper  — ściana galerii (tło), ink — głęboka czerń, brass — mosiądz ram i wyróżnień,
 * stone  — tekst drugorzędny, hairline — linie podziału, plaster — tło sekcji/wnętrz.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: { DEFAULT: '1.25rem', md: '2rem', xl: '3rem' }, screens: { '2xl': '1440px' } },
    extend: {
      colors: {
        paper: '#FAF9F6',
        plaster: '#F1EEE7',
        ink: { DEFAULT: '#111111', soft: '#2B2926' },
        stone: '#6E6A62',
        hairline: '#E4E0D7',
        brass: { DEFAULT: '#A8875A', deep: '#8A6C42', light: '#D9C6A3' },
        oak: '#C8A27A',
        danger: '#9B2C2C',
      },
      fontFamily: {
        display: ['"Bodoni Moda Variable"', 'Didot', 'Georgia', 'serif'],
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
      letterSpacing: { label: '0.02em', display: '-0.02em' },
      maxWidth: { prose: '62ch' },
      transitionTimingFunction: { gallery: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};

export default config;
