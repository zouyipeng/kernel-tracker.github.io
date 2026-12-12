import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'SF Pro Display',
          'PingFang SC',
          'Hiragino Sans GB',
          'Microsoft YaHei',
          'Noto Sans CJK SC',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      colors: {
        canvas: '#f5f5f7',
        surface: '#ffffff',
        ink: {
          DEFAULT: '#1d1d1f',
          secondary: '#5f5f64',
          tertiary: '#707075',
        },
        hairline: 'rgba(0, 0, 0, 0.08)',
        'hairline-soft': 'rgba(0, 0, 0, 0.05)',
        accent: {
          DEFAULT: '#0071e3',
          hover: '#0077ed',
          soft: 'rgba(0, 113, 227, 0.10)',
        },
        feature: {
          DEFAULT: '#1f7a36',
          soft: '#e8f5ec',
        },
        bug: {
          DEFAULT: '#d70015',
          soft: '#fdecee',
        },
        perf: {
          DEFAULT: '#9a6700',
          soft: '#fff7e6',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.04), 0 10px 30px -18px rgba(0, 0, 0, 0.18)',
        lift: '0 2px 6px rgba(0, 0, 0, 0.05), 0 24px 48px -20px rgba(0, 0, 0, 0.22)',
        float: '0 8px 30px -10px rgba(0, 0, 0, 0.15)',
      },
      transitionTimingFunction: {
        'out-apple': 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
export default config
