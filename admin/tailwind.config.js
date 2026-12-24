/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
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
        base: {
          black: '#171717',
          900: '#0d0d0d',
          800: '#1b1b1a',
          700: '#242423',
        },
        accent: {
          DEFAULT: '#2D493B',
          dim: '#1e3128',
          glow: '#5b9377',
        },
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        heading: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        brutal: '4px 4px 0 #070707',
        'brutal-forest': '4px 4px 0 #2D493B',
        'brutal-crimson': '4px 4px 0 #A31C1B',
      },
    },
  },
  plugins: [],
};
