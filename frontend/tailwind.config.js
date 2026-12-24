/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sym: {
          charcoal: '#171717',
          void: '#0d0d0d',
          surface: '#1e1e1e',
          raised: '#252524',
          forest: '#2D493B',
          'forest-bright': '#3b614e',
          'forest-deep': '#1e3128',
          crimson: '#A31C1B',
          'crimson-bright': '#c22422',
          ink: '#f2f1ec',
          muted: '#a6a49d',
          dim: '#7c7a74',
        },
        accent: {
          DEFAULT: '#2D493B',
          dim: '#1e3128',
          glow: '#5b9377',
        },
        brand: {
          gold: '#5b9377',
          black: '#171717',
          white: '#f2f1ec',
          gray: '#a6a49d',
          success: '#3b614e',
          warning: '#c88a2e',
          danger: '#A31C1B',
        },
        base: {
          black: '#171717',
          900: '#0d0d0d',
          800: '#1b1b1a',
          700: '#242423',
          600: '#2f2f2d',
        },
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        heading: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        price: ['"JetBrains Mono"', 'monospace'],
        mono: ['"JetBrains Mono"', 'monospace'],
        serif: ['"Playfair Display"', 'serif'],
      },
      boxShadow: {
        glow: '0 0 28px rgba(163, 28, 27, 0.28)',
        brutal: '4px 4px 0 #070707',
        'brutal-forest': '4px 4px 0 #2D493B',
        'brutal-crimson': '4px 4px 0 #A31C1B',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        floatY: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        marquee: 'marquee 26s linear infinite',
        floatY: 'floatY 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
