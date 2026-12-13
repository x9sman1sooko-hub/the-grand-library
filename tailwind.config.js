/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Cinzel', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        obsidian: '#0A0812',
        velvet: '#150E24',
        royal: '#22153A',
        gold: {
          DEFAULT: '#D4AF37',
          light: '#F3D578',
          dark: '#9C7A1C',
        },
        parchment: '#F4EDE0',
      },
    },
  },
  plugins: [],
};
