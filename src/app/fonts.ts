import localFont from 'next/font/local';

export const geist = localFont({
  src: './fonts/Geist-Variable.woff2',
  variable: '--font-geist',
  weight: '100 900',
  display: 'swap',
});

export const bricolage = localFont({
  src: './fonts/BricolageGrotesque-opsz.woff2',
  variable: '--font-bricolage',
  weight: '200 800',
  display: 'swap',
});
