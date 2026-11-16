/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    '../../packages/shared/src/**/*.{js,ts,jsx,tsx}'
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: {
          bg: '#FBFBFA',
          card: '#FFFFFF',
          border: '#E8E8E4',
          subtle: '#F4F4F1'
        },
        ink: {
          primary: '#1A1A1C',
          secondary: '#6E6E75',
          muted: '#9E9EA4'
        },
        charcoal: {
          bg: '#141416',
          card: '#1C1C1F',
          border: '#2A2A2E',
          subtle: '#222226'
        },
        accent: {
          DEFAULT: '#25354C',
          hover: '#1B2637',
          light: '#EBF1F8',
          dark: '#3A4D6B'
        },
        status: {
          completed: '#16A34A',
          completedBg: '#F0FDF4',
          incomplete: '#D97706',
          incompleteBg: '#FFFBEB',
          progress: '#2563EB',
          progressBg: '#EFF6FF'
        }
      },
      fontFamily: {
        serif: ['Lora', 'Georgia', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};

