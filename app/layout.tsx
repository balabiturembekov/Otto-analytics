import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "OTTO Orders Analytics",
  description: "Bestellanalytik für den OTTO-Marktplatz",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body className={inter.className}>
        {children}
        <Toaster 
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            style: {
              background: '#000',
              border: '1px solid #1a1a1a',
              color: '#fff',
            },
            className: 'vercel-toast',
          }}
        />
      </body>
    </html>
  );
}

