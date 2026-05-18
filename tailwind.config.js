/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Newsreader', 'Georgia', 'serif'],
        tech: ['"Space Grotesk"', 'monospace'],
      },
      colors: {
        cyber: {
          bg: '#050505',
          text: '#EBEBEB',
          accent: '#10B981',
          muted: 'rgba(235, 235, 235, 0.5)',
        },
      },
      borderRadius: {
        '3xl': '1.5rem',
      },
      transitionTimingFunction: {
        cyber: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
