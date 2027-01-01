import { youtube } from './core'
import {
  buildConfig,
  type CollectionConfig,
  type Field,
  type Access,
  type GlobalConfig,
  type Block,
} from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { resendAdapter } from '@payloadcms/email-resend'
import sharp from 'sharp'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const admin: Access = ({ req }) => req.user?.collection === 'users'
const locked = { read: admin, create: admin, update: admin, delete: admin }
const text = (name: string, required = false, localized = false): Field => ({
  name,
  type: 'text',
  required,
  localized,
})
const long = (name: string): Field => ({ name, type: 'textarea', localized: true })
const num = (name: string, required = false): Field => ({ name, type: 'number', min: 0, required })
const check = (name: string, defaultValue = false): Field => ({
  name,
  type: 'checkbox',
  defaultValue,
})
const pick = (name: string, options: string[]): Field => ({
  name,
  type: 'select',
  options,
  defaultValue: options[0],
  required: true,
})
const img = (name = 'image'): Field => ({ name, type: 'upload', relationTo: 'media' })
const list = (name: string, fields: Field[]): Field => ({ name, type: 'array', fields })
const links = list('links', [text('label', true, true), text('url', true)])
const photos = list('photos', [img(), text('credit')])
const date: Field = {
  name: 'date',
  type: 'date',
  required: true,
  admin: { date: { pickerAppearance: 'dayAndTime' } },
}
const body: Field = { name: 'body', type: 'richText', localized: true }
const seo = [text('seoTitle', false, true), long('seoDescription')]
const title = text('title', true, true)
const collection = (slug: string, fields: Field[], open = false): CollectionConfig => ({
  slug,
  fields,
  access: { ...locked, ...(open ? { read: () => true } : {}) },
  admin: { useAsTitle: fields[0]?.type === 'text' ? fields[0].name : 'id' },
})
async function invalidate({ req }: { req: import('payload').PayloadRequest }) {
  if (req.payloadAPI === 'REST') {
    const { revalidatePath } = await import('next/cache.js')
    revalidatePath('/', 'layout')
  }
}
const content = (slug: string, fields: Field[]): CollectionConfig => ({
  ...collection(slug, [
    title,
    {
      ...text('slug', true),
      unique: true,
      validate: (v: unknown) =>
        (typeof v === 'string' && /^[a-zčćšđž0-9]+(-[a-zčćšđž0-9]+)*$/.test(v)) ||
        'Use lowercase words separated by hyphens',
    } as Field,
    img(),
    long('description'),
    check('featured'),
    ...fields,
    ...seo,
  ]),
  hooks: { afterChange: [invalidate], afterDelete: [invalidate] },
  versions: { drafts: true },
  access: { ...locked, read: (args) => admin(args) || { _status: { equals: 'published' } } },
})
const sections: Record<string, string> = {
  latestNews: 'news',
  featuredRelease: 'music',
  latestReleases: 'music',
  featuredVideo: 'videos',
  latestVideos: 'videos',
  upcomingConcerts: 'concerts',
  featuredMerchandise: 'products',
  galleryPreview: 'photos',
}
const blocks: Block[] = [
  ...Object.keys(sections),
  'hero',
  'announcement',
  'introduction',
  'newsletter',
  'richText',
  'callToAction',
].map((slug) => ({
  slug,
  fields: [
    text('heading', false, true),
    long('copy'),
    img(),
    links,
    ...(slug === 'richText' ? [body] : []),
    ...(sections[slug]
      ? [
          {
            name: 'items',
            type: 'relationship',
            relationTo: sections[slug],
            hasMany: true,
          } as Field,
          num('limit'),
          check('featuredOnly'),
        ]
      : []),
  ],
}))
const globalConfig = (slug: string, fields: Field[]): GlobalConfig => ({
  slug,
  fields,
  hooks: { afterChange: [invalidate] },
  access: { read: () => true, update: admin },
})
const env = process.env
const mail = env.RESEND_API_KEY && env.NODE_ENV === 'production'
export default buildConfig({
  serverURL: env.SITE_URL,
  secret: env.PAYLOAD_SECRET!,
  sharp,
  editor: lexicalEditor(),
  graphQL: { disable: true },
  admin: { user: 'users', importMap: { baseDir: path.resolve('src') } },
  typescript: { autoGenerate: false },
  localization: { locales: ['en', 'sr'], defaultLocale: 'en', fallback: true },
  db: sqliteAdapter({
    transactionOptions: { behavior: 'immediate' },
    client: { url: env.DATABASE_URL! },
    push: false,
    migrationDir: path.resolve('src/migrations'),
  }),
  email: mail
    ? resendAdapter({
        apiKey: env.RESEND_API_KEY!,
        defaultFromAddress: env.FROM_EMAIL!,
        defaultFromName: 'Vever',
      })
    : () => ({
        name: 'development',
        defaultFromAddress: 'demo@example.com',
        defaultFromName: 'Demo',
        sendEmail: async ({ html, text }) => {
          if (env.NODE_ENV === 'production') throw Error('Resend not configured')
          console.log(html || text)
        },
      }),
  collections: [
    {
      ...collection('users', []),
      auth: { forgotPassword: { minRequestInterval: 0 }, maxLoginAttempts: 5 },
      admin: { useAsTitle: 'email' },
      access: { ...locked, admin: ({ req }) => req.user?.collection === 'users' },
    },
    {
      ...collection('customers', [text('name', true), list('addresses', [text('address', true)])]),
      auth: {
        maxLoginAttempts: 5,
        forgotPassword: {
          minRequestInterval: 0,
          generateEmailHTML: (args) =>
            `<a href="${env.SITE_URL}/reset?token=${args?.token}">Reset password</a>`,
        },
      },
      access: { ...locked, admin: () => false },
    },
    {
      ...collection('media', [text('alt', true, true)], true),
      upload: {
        staticDir: path.resolve(env.MEDIA_DIR || 'media'),
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4'],
      },
    },
    content('pages', [body, photos, { name: 'layout', type: 'blocks', blocks }]),
    collection('newsCategories', [title], true),
    collection('productCategories', [title], true),
    content('news', [
      date,
      text('author'),
      body,
      { name: 'categories', type: 'relationship', relationTo: 'newsCategories', hasMany: true },
    ]),
    content('music', [
      date,
      pick('format', ['Album', 'EP', 'Single']),
      list('tracks', [title, text('duration')]),
      long('credits'),
      links,
      text('embed'),
    ]),
    content('videos', [
      date,
      {
        name: 'youtube',
        type: 'text',
        required: true,
        validate: (v: unknown) =>
          (typeof v === 'string' &&
            /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(v) &&
            !!youtube(v)) ||
          'Enter a YouTube video URL',
      },
      text('category'),
    ]),
    content('photos', [date, text('category'), photos, text('photographer')]),
    content('members', [text('role', true, true), links, num('position'), check('active', true)]),
    content('concerts', [
      date,
      text('venue', true),
      text('city', true),
      text('country'),
      text('tickets'),
      text('eventUrl'),
      pick('state', ['scheduled', 'sold out', 'postponed', 'cancelled']),
    ]),
    content('products', [
      { name: 'category', type: 'relationship', relationTo: 'productCategories' },
      photos,
      num('price', true),
      num('sale'),
      check('available', true),
      {
        name: 'variants',
        type: 'array',
        required: true,
        minRows: 1,
        fields: [
          text('option', true),
          {
            name: 'stock',
            type: 'number',
            min: 0,
            required: true,
            validate: (v: unknown) => Number.isSafeInteger(v) || 'Whole numbers only',
          },
        ],
      },
    ]),
    collection('orders', [
      text('email', true),
      { name: 'customer', type: 'relationship', relationTo: 'customers' },
      text('shipping', true),
      { name: 'lines', type: 'json', required: true },
      num('total', true),
      text('currency', true),
      text('payment'),
      pick('state', ['pending', 'paid', 'shipped', 'cancelled']),
    ]),
    collection('subscribers', [
      { name: 'email', type: 'email', unique: true, required: true },
      text('name'),
      pick('state', ['pending', 'confirmed', 'unsubscribed']),
      text('consent'),
      { name: 'token', type: 'text', defaultValue: randomUUID, unique: true },
      text('preferences'),
    ]),
    collection('submissions', [
      text('name'),
      text('email'),
      text('subject'),
      text('inquiry'),
      long('message'),
    ]),
  ],
  globals: [
    globalConfig('header', [img('logo'), links]),
    globalConfig('footer', [long('copy'), links]),
    globalConfig('settings', [
      text('bandName'),
      img('logo'),
      img('favicon'),
      text('email'),
      text('booking'),
      text('management'),
      links,
      ...seo,
      { name: 'currency', type: 'text', defaultValue: 'RSD', required: true },
      check('manual', true),
      long('instructions'),
    ]),
  ],
})
