import './globals.css'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { AuthProvider } from '@/context/AuthContext'
import { IngestionProvider } from '@/context/IngestionContext'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Jyot Portal',
  description: 'Master Data Management',
  icons: {
    icon: '/jyot-logo.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <IngestionProvider>
            {children}
          </IngestionProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
