/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        navy: {
          950: '#070E1D',
          900: '#0B162C',
          850: '#0F1F3D',
          800: '#152A4F',
          700: '#1E3A6A',
          600: '#2A4E8C',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F7F9FC',
          subtle: '#F1F5F9',
          border: '#E2E8F0',
        },
        intel: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#0D9488',
          600: '#0F766E',
          700: '#115E59',
        },
        ai: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        elevated: '0 10px 25px -5px rgba(11, 22, 44, 0.08), 0 4px 10px -3px rgba(11, 22, 44, 0.04)',
      },
    },
  },
  plugins: [],
};
