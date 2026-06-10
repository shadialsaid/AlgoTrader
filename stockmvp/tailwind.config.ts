import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#1A3C5E', light: '#E8F0F9' },
        accent: { DEFAULT: '#2E7D32', light: '#E8F5E9', mid: '#A5D6A7' },
        warning: { DEFAULT: '#E65100', light: '#FFF3E0' },
        danger: { DEFAULT: '#B71C1C', light: '#FFEBEE' },
        neutral: {
          50: '#FAFAFA',
          100: '#F5F5F5',
          200: '#E0E0E0',
          600: '#757575',
          900: '#212121',
        },
      },
      keyframes: {
        'flash-green': {
          '0%': { backgroundColor: '#A5D6A7' },
          '100%': { backgroundColor: 'transparent' },
        },
        'flash-red': {
          '0%': { backgroundColor: '#EF9A9A' },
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
