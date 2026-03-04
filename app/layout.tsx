import type { Metadata } from 'next';
import { Geist_Mono, Crimson_Pro } from 'next/font/google';
import './globals.css';

const geistMono = Geist_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
});

const crimson = Crimson_Pro({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['300', '400', '600'],
  style: ['normal', 'italic'],
});

export const metadata: Metadata = {
  title: 'Bookmark Rescuer',
  description: 'Resurrect forgotten bookmarks with AI',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en' className='dark'>
      <body
        className={`${geistMono.variable} ${crimson.variable} font-mono antialiased bg-[#080808] min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
