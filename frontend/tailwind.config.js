/** @type {import('tailwindcss').Config} */
/**
 * PharmaLead AI design tokens.
 * Brand: deep navy + refined teal + neutral white, with an indigo accent reserved for AI surfaces.
 * Semantic colors (canvas/ink/line) resolve through CSS variables so light & dark themes stay in sync.
 */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Inter for Latin; Noto Sans covers Kannada, Devanagari (Hindi), Tamil, Telugu and Malayalam.
        sans: [
          'Inter',
          '"Noto Sans Kannada"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Tamil"',
          '"Noto Sans Telugu"',
          '"Noto Sans Malayalam"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        // Type scale — display / title / heading / body / table / label / meta
        'display': ['2.5rem', { lineHeight: '1.1', letterSpacing: '-0.035em', fontWeight: '600' }],
        'title': ['1.5rem', { lineHeight: '1.25', letterSpacing: '-0.025em', fontWeight: '600' }],
        'heading': ['0.9375rem', { lineHeight: '1.4', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body': ['0.8125rem', { lineHeight: '1.5' }],
        'table': ['0.8125rem', { lineHeight: '1.35' }],
        'label': ['0.75rem', { lineHeight: '1.35', fontWeight: '500' }],
        'meta': ['0.6875rem', { lineHeight: '1.35' }],
        'metric': ['1.625rem', { lineHeight: '1.1', letterSpacing: '-0.03em', fontWeight: '600' }],
      },
      spacing: {
        4.5: '1.125rem',
        5.5: '1.375rem',
        sidebar: '15rem',
        'sidebar-collapsed': '4rem',
        topbar: '3.5rem',
      },
      colors: {
        // Brand: dark teal + deep navy with a cyan accent (PharmaLead AI v3)
        navy: {
          950: '#05202D',
          900: '#092B3D',
          850: '#0C3448',
          800: '#103D53',
          700: '#1A5068',
          600: '#26647F',
        },
        brand: {
          950: '#032A30',
          900: '#063B43',
          800: '#0A4B54',
          700: '#0F5F69',
          cyan: '#20D6D0',
          soft: '#DDF9F7',
        },
        canvas: 'rgb(var(--pl-canvas) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--pl-surface) / <alpha-value>)',
          muted: 'rgb(var(--pl-surface-muted) / <alpha-value>)',
          subtle: 'rgb(var(--pl-surface-subtle) / <alpha-value>)',
          border: 'rgb(var(--pl-line) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--pl-ink) / <alpha-value>)',
          secondary: 'rgb(var(--pl-ink-secondary) / <alpha-value>)',
          tertiary: 'rgb(var(--pl-ink-tertiary) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--pl-line) / <alpha-value>)',
          strong: 'rgb(var(--pl-line-strong) / <alpha-value>)',
        },
        intel: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          400: '#2DD4BF',
          500: '#0D9488',
          600: '#0F766E',
          700: '#115E59',
        },
        ai: {
          50: '#F5F4FF',
          100: '#ECEAFF',
          400: '#8B85FF',
          500: '#635BFF',
          600: '#5249F5',
          700: '#4338CA',
        },
        success: { DEFAULT: '#16A37A', soft: '#E8F7F1' },
        warning: { DEFAULT: '#E9A23B', soft: '#FDF5E7', ink: '#9A5B0B' },
        danger: { DEFAULT: '#DC5B62', soft: '#FDEEEF', ink: '#B4323A' },
      },
      borderRadius: {
        card: '10px',
      },
      boxShadow: {
        '2xs': '0 1px 1px 0 rgba(16, 27, 51, 0.05)',
        card: '0 1px 2px 0 rgba(16, 27, 51, 0.04), 0 0 0 0 rgba(16, 27, 51, 0)',
        'card-hover': '0 4px 14px -4px rgba(16, 27, 51, 0.10), 0 1px 2px 0 rgba(16, 27, 51, 0.04)',
        elevated: '0 16px 40px -12px rgba(16, 27, 51, 0.22), 0 4px 10px -4px rgba(16, 27, 51, 0.06)',
        focus: '0 0 0 3px rgba(13, 148, 136, 0.28)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
        'fade-up': 'fade-up 0.22s ease-out both',
      },
    },
  },
  plugins: [],
};
