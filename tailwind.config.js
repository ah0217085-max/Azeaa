/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F7F5F0',
        ivory: '#FFFFFF',
        stone: '#F2F0EC',
        obsidian: '#0B0B0C',
        charcoal: '#141414',
        slate: '#5E5A54',
        champagne: '#D4AF37',
        gold2: '#F3E2A2',
        hairline: '#DFDCD5',
        forest: '#164234',
        'forest-soft': '#EAF3EF',
        amber: '#8A5A10',
        'amber-soft': '#FBF3E4',
      },
      fontFamily: {
        sans: ['Tajawal', 'Inter', 'sans-serif'],
        heading: ['Cairo', 'Playfair Display', 'serif'],
        serif: ['Playfair Display', 'Cairo', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        float: '0 20px 50px rgba(11,11,12,0.08)',
      },
    },
  },
  plugins: [],
};
