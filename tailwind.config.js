/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          mint:  '#9AE4D3',
          teal:  '#5A7B74',
          dark:  '#0f0f0f',
          salmon:     '#CBA299',
          'salmon-soft': '#E6C7BD',
          coffee:     '#8B6F66',
          wine:       '#6D293C',
          cream:      '#F7F1EC',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans:    ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '22px',
        '4xl': '28px',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(90,123,116,0.12), 0 1px 0 rgba(255,255,255,0.8) inset',
        card:  '0 2px 16px rgba(0,0,0,0.06)',
      },
      backdropBlur: {
        xs: '4px',
      },
    },
  },
  plugins: [],
}
