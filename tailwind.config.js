/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#123D32',
          'primary-hover': '#0D2E25',
          secondary: '#208568',
          'secondary-light': '#E9F5F0',
          accent: '#E9A83A',
          'accent-light': '#FDF5E6',
          bg: '#F6F7F5',
          surface: '#FFFFFF',
          text: '#252B29',
          muted: '#616E6A',
          border: '#DCE4DF',
        },
      },
      fontFamily: {
        sans: ['Tajawal', 'Inter', 'system-ui', 'sans-serif'],
        latin: ['Inter', 'Tajawal', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(18, 61, 50, 0.06), 0 1px 4px -1px rgba(18, 61, 50, 0.04)',
        card: '0 8px 24px -6px rgba(18, 61, 50, 0.08), 0 2px 8px -2px rgba(18, 61, 50, 0.04)',
        'card-hover': '0 18px 38px -10px rgba(18, 61, 50, 0.14), 0 6px 14px -4px rgba(18, 61, 50, 0.06)',
        elevated: '0 24px 48px -12px rgba(18, 61, 50, 0.18)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};
