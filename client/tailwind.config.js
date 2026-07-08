/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      colors: {
        // === Core surfaces ===
        void: '#0D1117',
        surface: {
          DEFAULT: '#0D1117',
          1: '#161B27',
          2: '#1E2535',
          3: '#252D3D',
        },
        border: {
          DEFAULT: '#252D3D',
          bright: '#3A4560',
        },
        // === Text ===
        frost: {
          DEFAULT: '#CDD9F0',
          dim: '#8496B8',
          muted: '#5A6A85',
        },
        // === Brand ===
        amber: {
          DEFAULT: '#F0A500',
          dim: '#C07800',
          glow: 'rgba(240,165,0,0.2)',
        },
        ember: {
          DEFAULT: '#FF6B35',
          dim: '#CC4400',
        },
        // === Rating tier colors (CF/LC rank system — meaningful, not decorative) ===
        tier: {
          gray: '#8496B8',      // unrated / newbie
          green: '#1EAA5C',     // pupil / easy accepted
          cyan: '#1AA3C8',      // specialist
          blue: '#4A90D9',      // expert / Div.2
          violet: '#9B5DEB',    // candidate master
          orange: '#FF8C00',    // master
          red: '#E03C3C',       // grandmaster / wrong / danger
          gold: '#F0A500',      // legendary grandmaster / top placement
        },
        // === Semantic ===
        success: '#1EAA5C',
        danger: '#E03C3C',
        warning: '#F0A500',
      },
      backgroundImage: {
        'void-gradient': 'linear-gradient(180deg, #0D1117 0%, #0A0F1A 100%)',
        'surface-gradient': 'linear-gradient(135deg, #161B27 0%, #1E2535 100%)',
        'amber-glow': 'radial-gradient(ellipse at top, rgba(240,165,0,0.12) 0%, transparent 60%)',
        'card-shine': 'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
        'heatmap-cell': 'linear-gradient(135deg, rgba(240,165,0,0.9), rgba(255,107,53,0.7))',
      },
      boxShadow: {
        'amber': '0 0 24px rgba(240,165,0,0.25)',
        'amber-sm': '0 0 12px rgba(240,165,0,0.15)',
        'card': '0 4px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.04)',
        'card-hover': '0 8px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)',
        'tier-violet': '0 0 16px rgba(155,93,235,0.3)',
        'tier-gold': '0 0 16px rgba(240,165,0,0.3)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'heatmap-fill': 'heatmapFill 0.8s cubic-bezier(0.16, 1, 0.3, 1) both',
        'heatmap-pulse': 'heatmapPulse 0.3s ease-out',
        'rating-bar': 'ratingBar 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
        'cursor-blink': 'cursorBlink 1s step-end infinite',
        shimmer: 'shimmer 1.8s infinite',
        'count-up': 'fadeIn 0.5s ease-out',
        'marquee': 'marquee 40s linear infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        heatmapFill: {
          from: { opacity: '0', transform: 'scaleY(0)' },
          to: { opacity: '1', transform: 'scaleY(1)' },
        },
        heatmapPulse: {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.35)' },
          '100%': { transform: 'scale(1)' },
        },
        ratingBar: {
          from: { transform: 'scaleX(0)', transformOrigin: 'left' },
          to: { transform: 'scaleX(1)', transformOrigin: 'left' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-500px 0' },
          '100%': { backgroundPosition: '500px 0' },
        },
        cursorBlink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};
