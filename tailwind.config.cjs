/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FCFBF8',
          100: '#FAF8F4',
          200: '#F5F1E8',
          300: '#EFEAE0',
          400: '#E5DFD3',
          500: '#D4CCC0',
        },
        ink: {
          900: '#1F1D1A',
          800: '#2E2A25',
          600: '#5C554C',
          500: '#78716C',
          400: '#9C948A',
        },
        prov: {
          human: '#E5A93B',
          humanBg: '#FEF0B8',
          ai: '#4A89C7',
          aiBg: '#DCEBFF',
          co: '#9364C7',
          coBg: '#EFE3FA',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Noto Sans SC"',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
