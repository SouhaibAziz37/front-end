import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '../context/AppContext';

export const metadata: Metadata = {
  title: 'Batting Craft — AI Cricket Batting Technique Platform',
  description: 'AI-powered gesture analysis and biomechanics evaluation for cricket batsmen',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#01101E] text-[#F2F5F7] min-h-screen">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
