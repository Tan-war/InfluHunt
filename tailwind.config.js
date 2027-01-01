/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Phones are below md (768px), tablets md to 1199px, the web layout from 1200px (web).
      screens: { web: '1200px' },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Segoe UI"', 'Roboto', 'sans-serif'],
        // Brand pages only (landing page, Find opportunities, job details, profile, recruiter public page, recruiter profile form, My job listings, View applicants, Post an opportunity / Edit job, Find talent, the candidate profile, Messages and Notifications; job drafts live in the job_drafts table, saved creators in saved_candidates).
        brand: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      colors: {
        page: '#F5F5F7',
        ink: '#1D1D1F',
        muted: '#6E6E73',
        line: '#D2D2D7',
        accent: '#0071E3',
        // Brand pages only (landing page, Find opportunities, job details, profile, recruiter public page, recruiter profile form, My job listings, View applicants, Post an opportunity / Edit job, Find talent, the candidate profile, Messages and Notifications; job drafts live in the job_drafts table, saved creators in saved_candidates): the navy/orange brand look.
        brand: {
          navy: '#17142E',
          orange: '#FF5A1F',
          rust: '#C2410C',
          peach: '#FFB38A',
          bg: '#F8F7FC',
          lilac: '#F1EDFF',
          slate: '#5B5775',
          haze: '#C9C3E6',
          border: '#EBE9F2',
          green: '#15803D',
          'green-bg': '#E7F6EC',
          // Step descriptions on the navy card.
          dim: '#C9C3E6',
        },
      },
      borderRadius: {
        card: '16px',
        input: '12px',
      },
      maxWidth: {
        content: '960px',
      },
    },
  },
  plugins: [],
}
