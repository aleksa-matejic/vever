import { records, origin } from '@/data'
export const dynamic = 'force-dynamic'
export default async function sitemap() {
  const urls = ['', '/contact']
  for (const key of ['news', 'music', 'videos', 'photos', 'concerts', 'products', 'pages']) {
    const base = key === 'pages' ? '' : '/' + (key === 'products' ? 'merchandise' : key)
    if (base) urls.push(base)
    for (const d of await records(key)) if (d.slug !== 'home') urls.push(base + '/' + d.slug)
  }
  return urls.map((path) => ({ url: origin + path }))
}
