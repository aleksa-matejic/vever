import { getPayload } from 'payload'
import config from './payload.config'
import sharp from 'sharp'
import { renameSync, existsSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
if (
  process.env.NODE_ENV === 'production' ||
  process.env.DATABASE_URL !== 'file:./vever.db' ||
  process.env.SITE_URL !== 'http://localhost:3000'
)
  throw Error('Local demo only')
if (process.argv.includes('--reset')) {
  if (process.env.NODE_ENV !== 'development' || process.env.MEDIA_DIR !== 'media')
    throw Error('Set NODE_ENV=development')
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  if (
    (await prompt.question(
      'Stop the server first. Replace the entire demo DB and media? Type RESET: ',
    )) !== 'RESET'
  )
    process.exit(1)
  prompt.close()
  const stamp = Date.now()
  for (const f of ['vever.db', 'vever.db-wal', 'vever.db-shm', 'media'])
    if (existsSync(f)) renameSync(f, f + '.backup-' + stamp)
}
const p = await getPayload({ config })
await p.db.migrate()
async function add(
  collection: string,
  data: Record<string, unknown>,
  key = 'slug',
  filePath?: string,
) {
  const old = await p.find({ collection, where: { [key]: { equals: data[key] } }, limit: 1 })
  return old.docs[0]?.id ?? (await p.create({ collection, data, filePath })).id
}
const password = 'NightTrain!2027'
await add('users', { email: 'admin@example.com', password }, 'email')
const customers = []
for (const name of ['Luka', 'Mina', 'Ivan'])
  customers.push(
    await add(
      'customers',
      {
        name,
        email: name.toLowerCase() + '@example.com',
        password,
        addresses: [{ address: 'Dunavska 14, Novi Sad, Serbia' }],
      },
      'email',
    ),
  )
const live = await add('media', { alt: 'Vever live in Belgrade' }, 'alt', 'public/live.png')
const covers: (string | number)[] = []
for (let i = 0; i < 10; i++) {
  const color = ['#c2afff', '#ff5834', '#cbff82', '#fff', '#5992ff'][i % 5]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#19181f"/><g fill="none" stroke="${color}" stroke-width="3">${Array.from({ length: 85 }, (_, j) => `<ellipse cx="400" cy="400" rx="${330 - j * 2}" ry="${80 + j * 2}" transform="rotate(${j * (i + 1) * 0.7} 400 400)"/>`).join('')}</g><text x="30" y="54" font-family="sans-serif" font-size="26" fill="white">VEVER   /   VVR–0${i + 1}</text></svg>`
  const file = 'public/art' + i + '.png'
  await sharp(Buffer.from(svg)).png().toFile(file)
  covers.push(await add('media', { alt: 'VVR sleeve ' + (i + 1) }, 'alt', file))
}
const link = (label: string, url: string) => ({ label, url })
const names = [
  'Afterglow',
  'Static Bloom',
  'Night Drive',
  'Echo Chamber',
  'Blue Hours',
  'No Signal',
  'Glass Cities',
  'Low Tide',
]
const article = [
  'The Afterglow tour begins this spring',
  'Inside the studio with Vever',
  'New single Night Drive is out',
  'Behind the Echo Chamber video',
  'Blue Hours on vinyl',
  'A letter from the road',
  'Our first festival show',
  'Meet the band',
]
const category = await add('newsCategories', { title: 'Band news' }, 'title')
const photos = [live, ...covers.slice(0, 3)].map((image) => ({ image, credit: 'Vever archive' }))
const base = (title: string, i: number) => ({
  title,
  slug: title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll(' ', '-'),
  date: new Date(Date.now() - i * 864000000).toISOString(),
  _status: 'published',
  image: covers[i],
  featured: i === 0,
})
const rich = (value: string) => ({
  root: {
    type: 'root',
    version: 1,
    children: [
      { type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text: value }] },
    ],
  },
})
for (const [i, name] of names.entries()) {
  const description = [
    'We’re taking the new record on the road, starting with an intimate hometown set in Belgrade.',
    'Five musicians, two tape machines and three weeks in a converted cinema.',
    'Written on the last bus home, this track grew from a single repeating bass line.',
    'A midnight shoot in an empty factory brought the song to life.',
    'Our first pressing comes on translucent blue vinyl.',
    'Thanks to everyone who sang with us in Novi Sad.',
    'We played at dusk as the river turned gold.',
    'We met in a rehearsal room above an old print shop.',
  ][i]
  await add('news', {
    ...base(article[i], i),
    image: i ? covers[i] : live,
    author: 'Mina',
    categories: [category],
    description,
    body: rich(
      'The songs have changed since we first played them together. We kept the rough edges, the room noise and the sound of all five voices coming in at once. See you at the next show.',
    ),
  })
  if (i < 7)
    await add('music', {
      ...base(name, i),
      description,
      format: i < 2 ? 'Album' : i === 2 ? 'EP' : 'Single',
      tracks: names
        .slice(i, i + (i < 2 ? 6 : i === 2 ? 4 : 1))
        .map((title, j) => ({ title, duration: '3:2' + j })),
      credits: 'Written and produced by Vever',
      links: [
        link('Spotify', 'https://open.spotify.com/search/' + encodeURIComponent(name)),
        link('Apple Music', 'https://music.apple.com/'),
      ],
    })
  await add('videos', {
    ...base(name, i),
    image: live,
    description,
    youtube: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    category: 'Demo video',
  })
  if (i < 4)
    await add('photos', {
      ...base(['Live in Belgrade', 'Studio sessions', 'Tour diary', 'Sleeve studies'][i], i),
      photos,
      photographer: 'Vever archive',
      category: 'Archive',
    })
  if (i < 5)
    await add(
      'members',
      {
        ...base(['Vuk Ilić', 'Mina Nikolić', 'Ana Savić', 'Marko Jović', 'Petar Popov'][i], i),
        position: i,
        role: ['Vocals', 'Guitar', 'Bass', 'Keys', 'Drums'][i],
        description,
      },
      'title',
    )
  if (i < 6)
    await add('concerts', {
      ...base('Afterglow tour ' + (i + 1), i),
      date: new Date(Date.now() + (3 - i) * 21 * 86400000 + 864000000).toISOString(),
      venue: ['Dom omladine', 'SKC', 'Fabrika', 'Feedback', 'Kult', 'KC Grad'][i],
      city: ['Belgrade', 'Kragujevac', 'Novi Sad', 'Niš', 'Zrenjanin', 'Belgrade'][i],
      country: 'Serbia',
      state: i === 1 ? 'sold out' : 'scheduled',
      tickets: '/contact',
    })
}
for (const [i, title] of [
  'Tour tee',
  'Static hoodie',
  'Night Drive CD',
  'Echo vinyl',
  'Blue poster',
  'Logo tote',
  'Glass tee',
  'Low Tide CD',
  'Afterglow print',
  'Tour cap',
].entries()) {
  const category = await add(
    'productCategories',
    { title: ['Apparel', 'Apparel', 'Records', 'Records', 'Prints', 'Accessories'][i % 6] },
    'title',
  )
  const price = 1800 + i * 200
  const product = await add('products', {
    ...base(title, i),
    category,
    price,
    sale: i ? null : 1500,
    description: 'Limited run from the Afterglow collection.',
    variants: (/tee|hoodie/.test(title)
      ? ['S / Black', 'M / Black', 'L / Black']
      : ['Standard']
    ).map((option) => ({ option, stock: 12 })),
  })
  const email = 'fan' + i + '@example.com'
  await add('subscribers', { email, state: 'confirmed', consent: 'Demo' }, 'email')
  if (i < 5) {
    await add(
      'orders',
      {
        email: ['luka', 'mina', 'ivan'][i % 3] + '@example.com',
        shipping: 'Demo address ' + i,
        customer: customers[i % 3],
        currency: 'RSD',
        total: i ? price : 1500,
        lines: [{ product, title, qty: 1 }],
        payment: 'manual',
      },
      'shipping',
    )
    await add(
      'submissions',
      {
        email,
        name: 'Fan ' + i,
        subject: 'Summer festival',
        inquiry: 'Booking',
        message: 'Are you available in July?',
      },
      'email',
    )
  }
}
const routes = [
  'Home',
  'News',
  'Music',
  'Videos',
  'Photos',
  'Bio',
  'Concerts',
  'Merchandise',
  'Contact',
]
const nav = routes.map((label, i) => link(label, i ? '/' + label.toLowerCase() : '/'))
const social = [
  link('Instagram', 'https://instagram.com/'),
  link('YouTube', 'https://youtube.com/'),
  link('Spotify', 'https://open.spotify.com/'),
]
if (!(await p.findGlobal({ slug: 'settings' })).bandName) {
  await p.updateGlobal({
    slug: 'settings',
    data: {
      bandName: 'Vever',
      email: 'hello@vever.example',
      booking: 'booking@vever.example',
      management: 'team@vever.example',
      links: social,
      instructions: 'We will email you bank transfer details.',
      seoDescription: 'Alternative rock from Belgrade. Official music, tour dates and merchandise.',
    },
  })
  await p.updateGlobal({ slug: 'header', data: { links: nav } })
  await p.updateGlobal({
    slug: 'header',
    locale: 'sr',
    data: {
      links: (await p.findGlobal({ slug: 'header' })).links.map((l: object, i: number) => ({
        ...l,
        label: [
          'Početna',
          'Vesti',
          'Muzika',
          'Video',
          'Fotografije',
          'O nama',
          'Koncerti',
          'Prodavnica',
          'Kontakt',
        ][i],
      })),
    },
  })
  await p.updateGlobal({
    slug: 'footer',
    data: { copy: 'Independent music from Belgrade', links: social },
  })
}
await add('pages', {
  ...base('Bio', 0),
  image: live,
  description: 'Vever is a five-piece alternative rock band from Belgrade.',
  body: rich(
    'Formed in 2019 above a print shop, we grew up on Balkan new wave, shoegaze and the pulse of late-night electronic music.',
  ),
})
const homeID = await add('pages', {
  ...base('Home', 0),
  image: live,
  layout: [
    {
      blockType: 'hero',
      heading: 'Afterglow',
      copy: 'New album out now',
      image: live,
      links: [link('Listen now', '/music/afterglow'), link('Tour dates', '/concerts')],
    },
    ...[
      'latestNews',
      'upcomingConcerts',
      'latestReleases',
      'featuredMerchandise',
      'newsletter',
    ].map((blockType, i) => ({
      blockType,
      heading: [
        'Latest news',
        'Upcoming concerts',
        'Latest releases',
        'Merchandise',
        'Join the mailing list',
      ][i],
      limit: 3,
    })),
  ],
})
const home = await p.findByID({
  collection: 'pages',
  id: homeID,
  locale: 'sr',
  fallbackLocale: false,
  depth: 0,
})
if (!home.title)
  await p.update({
    collection: 'pages',
    id: homeID,
    locale: 'sr',
    data: {
      title: 'Početna',
      layout: home.layout.map((b: Record<string, unknown>, i: number) => ({
        ...b,
        heading: [
          'Afterglow',
          'Najnovije vesti',
          'Predstojeći koncerti',
          'Nova izdanja',
          'Prodavnica',
          'Prijavi se za novosti',
        ][i],
        ...(i === 0
          ? {
              copy: 'Novi album je objavljen',
              links: (b.links as object[]).map((l, j) => ({
                ...l,
                label: j ? 'Koncerti' : 'Slušaj',
              })),
            }
          : {}),
      })),
    },
  })
console.log('Seed complete')
process.exit()
