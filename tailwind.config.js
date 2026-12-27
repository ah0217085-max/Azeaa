/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F9F8F6',
        ivory: '#FFFFFF',
        stone: '#F2F0EC',
        obsidian: '#0D0D0D',
        slate: '#6B6661',
        champagne: '#BFA05E',
        hairline: '#E6E2DC',
        forest: '#1F4E3D',
        'forest-soft': '#EDF5F2',
        amber: '#9A6B16',
        'amber-soft': '#FBF4E6',
      },
      fontFamily: {
        sans: ['Tajawal', 'Inter', 'sans-serif'],
        heading: ['Cairo', 'Playfair Display', 'serif'],
        serif: ['Playfair Display', 'Cairo', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        float: '0 20px 50px rgba(13,13,13,0.08)',
      },
    },
  },
  plugins: [],
};
