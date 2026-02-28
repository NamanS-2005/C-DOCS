export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        'editor-bg': 'var(--color-bg)',
        'editor-surface': 'var(--color-surface)',
        'editor-border': 'var(--color-border)',
        'editor-accent': 'var(--color-accent)',
        'editor-accent-hover': 'var(--color-accent-hover)',
        'editor-text': 'var(--color-text)',
        'editor-muted': 'var(--color-muted)',
        'editor-ghost': 'var(--color-ghost)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.5s ease-out',
        'stagger-fade': 'staggerFade 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'pulse-glow': 'pulseGlow 2.5s infinite alternate',
        'sweep-glow': 'sweepGlow 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        staggerFade: {
          '0%': { opacity: '0', transform: 'translateY(20px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        pulseGlow: {
          '0%': { opacity: '0.6', filter: 'brightness(1) blur(20px)' },
          '100%': { opacity: '1', filter: 'brightness(1.5) blur(30px)' },
        },
        sweepGlow: {
          '0%': { backgroundPosition: '200% center' },
          '100%': { backgroundPosition: '-200% center' },
        }
      },
    },
  },
  plugins: [],
};
