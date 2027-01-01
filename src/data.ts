import config from '@payload-config'
import { getPayload } from 'payload'
import { cookies } from 'next/headers'
import { cache } from 'react'
export const origin = process.env.SITE_URL!
export const db = cache(async () => getPayload({ config }))
export const language = cache(async () =>
  (await cookies()).get('lang')?.value === 'sr' ? 'sr' : 'en',
)
export const settings = cache(async () =>
  (await db()).findGlobal({ slug: 'settings', locale: await language() }),
)
export const viewer = cache(async () => {
  const token = (await cookies()).get('customer')?.value
  if (!token) return null
  const p = await db()
  const { user } = await p.auth({ headers: new Headers({ Authorization: 'JWT ' + token }) })
  return user?.collection === 'customers'
    ? p.findByID({ collection: 'customers', id: user.id, depth: 0 })
    : null
})
export const records = cache(async (collection: string, slug?: string) => {
  const p = await db()
  return (
    await p.find({
      collection,
      locale: await language(),
      overrideAccess: false,
      pagination: false,
      depth: 2,
      sort:
        collection === 'members'
          ? 'position'
          : collection === 'concerts'
            ? 'date'
            : ['products', 'pages'].includes(collection)
              ? '-createdAt'
              : '-date',
      where: slug ? { slug: { equals: slug } } : undefined,
    })
  ).docs
})
