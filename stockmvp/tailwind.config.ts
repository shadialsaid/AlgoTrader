import type { Config } from 'tailwindcss'

// Dark-theme palette. The semantic neutral scale is inverted relative to a
// light theme: neutral-50 is the page background, neutral-900 is primary text.
const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: '#16202F', // cards, inputs, tables
        brand: { DEFAULT: '#5B9BD5', dark: '#12233B', light: '#1C2D47' },
        accent: { DEFAULT: '#5BC97E', light: '#15301F', mid: '#A5D6A7' },
        warning: { DEFAULT: '#FFA94D', light: '#3A2A16' },
        danger: { DEFAULT: '#EF5350', light: '#3A1B1E' },
        neutral: {
          50: '#0D1520', // page background
          100: '#1B2737', // hover / inset background
          200: '#2A3950', // borders, skeletons
          600: '#8FA3BC', // secondary text
          700: '#AFC0D4', // body text
          900: '#E8EFF7', // primary text
        },
      },
      keyframes: {
        'flash-green': {
          '0%': { backgroundColor: 'rgba(91, 201, 126, 0.35)' },
          '100%': { backgroundColor: 'transparent' },
        },
        'flash-red': {
          '0%': { backgroundColor: 'rgba(239, 83, 80, 0.35)' },
          '100%': { backgroundColor: 'transparent' },
        },
      },
      animation: {
        'flash-green': 'flash-green 1.5s ease-out',
        'flash-red': 'flash-red 1.5s ease-out',
      },
    },
  },
  plugins: [],
}

export default config
