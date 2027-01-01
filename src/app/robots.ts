export default function robots() {
  return {
    rules: { userAgent: '*', disallow: ['/admin', '/api/', '/account', '/cart'] },
    sitemap: process.env.SITE_URL + '/sitemap.xml',
  }
}
