/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./ui.html",
    "./ui.tsx",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'figma-dark': '#1e1e1e',
        'figma-darker': '#161616',
        'figma-blue': '#18a0fb',
        'figma-green': '#4caf50',
        'figma-yellow': '#ff9800',
        'figma-red': '#f44336',
        'figma-gray': '#8e8e8e',
      },
      fontFamily: {
        'figma': ['Inter', 'system-ui', 'sans-serif'],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
