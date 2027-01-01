import '@fontsource/barlow-condensed/800.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import './style.css'
import { language } from '@/data'
export const dynamic = 'force-dynamic'
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = await language()
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  )
}
