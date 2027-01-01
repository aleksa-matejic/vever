import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ArrowUpRight, ArrowRight, Play, CalendarDays, ArrowDown } from 'lucide-react'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { JsonObject } from 'payload'
import { db, settings, viewer, records, language, origin } from '@/data'
import { safe, youtube } from '@/core'
import { Navigation, Buy, Checkout, Form, Lightbox, Player, Receipt } from '../client'
import { Contact, Newsletter, Account, field } from '../forms'
type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<{ token?: string }> }
const routes: Record<string, string> = {
  news: 'news',
  music: 'music',
  videos: 'videos',
  photos: 'photos',
  concerts: 'concerts',
  merchandise: 'products',
}
const special = ['account', 'cart', 'contact', 'thanks', 'confirm', 'unsubscribe', 'reset']
async function resolve(params: Props['params']) {
  const [route = 'home', slug, extra] = (await params).path || []
  if (extra || (slug && !Object.hasOwn(routes, route))) notFound()
  const collection = Object.hasOwn(routes, route) ? routes[route] : 'pages'
  const doc =
    slug || (collection === 'pages' && !special.includes(route))
      ? (await records(collection, slug || route))[0]
      : undefined
  if ((slug || (collection === 'pages' && !special.includes(route))) && !doc) notFound()
  return {
    route,
    slug,
    collection,
    doc,
    url: route === 'home' ? '/' : '/' + route + (slug ? '/' + slug : ''),
  }
}
export async function generateMetadata({ params }: Props) {
  const { route, doc, url } = await resolve(params),
    s = await settings()
  const title = (doc?.seoTitle || doc?.title || route) + ' | ' + s.bandName
  const description = doc?.seoDescription || doc?.description || s.seoDescription
  return {
    metadataBase: new URL(origin),
    title,
    description,
    alternates: { canonical: url },
    icons: s.favicon?.url,
    robots: special.includes(route) && route !== 'contact' ? { index: false } : undefined,
    openGraph: {
      title,
      description,
      url,
      images: doc?.image?.url ? [doc.image.url] : s.logo?.url ? [s.logo.url] : ['/live.png'],
    },
  }
}
function picture(media: JsonObject, hero = false) {
  if (!media?.url) return null
  const url = new URL(media.url, origin)
  const src = url.origin === new URL(origin).origin ? url.pathname + url.search : url.href
  return media.mimeType?.startsWith('video') ? (
    <video src={src} autoPlay muted loop playsInline />
  ) : (
    <Image
      src={src}
      alt={media.alt || ''}
      width={media.width || 1000}
      height={media.height || 700}
      sizes={hero ? '100vw' : '(max-width:760px) 100vw, 40vw'}
      priority={hero}
    />
  )
}
const links = (items: JsonObject[]) =>
  items?.map((l) => (
    <a className="link" key={l.id} href={safe(l.url)}>
      {l.label}
      <ArrowUpRight size={16} />
    </a>
  ))
const sections: Record<string, string> = {
  latestNews: 'news',
  featuredRelease: 'music',
  latestReleases: 'music',
  featuredVideo: 'videos',
  latestVideos: 'videos',
  upcomingConcerts: 'concerts',
  featuredMerchandise: 'merchandise',
  galleryPreview: 'photos',
}
export default async function Page({ params, searchParams }: Props) {
  const { route, slug, collection, doc } = await resolve(params)
  const p = await db(),
    locale = await language(),
    sr = locale === 'sr',
    s = await settings()
  const header = await p.findGlobal({ slug: 'header', locale }),
    footer = await p.findGlobal({ slug: 'footer', locale })
  const t = (en: string, rs: string) => (sr ? rs : en)
  const date = (d: string, time = false) =>
    new Date(d).toLocaleString(sr ? 'sr-Latn' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: time ? 'short' : undefined,
      timeZone: 'Europe/Belgrade',
    })
  const price = (d: JsonObject) => (
    <>
      {d.sale != null && <del>{d.price}</del>} {d.sale ?? d.price} {s.currency}
    </>
  )
  const labels: Record<string, string> = {
    account: t('Account', 'Nalog'),
    cart: t('Cart', 'Korpa'),
    thanks: t('Thank you', 'Hvala'),
    reset: t('Reset password', 'Nova lozinka'),
    confirm: t('Confirm subscription', 'Potvrdi prijavu'),
    unsubscribe: t('Unsubscribe', 'Odjava'),
  }
  const heading =
    header.links?.find((l: JsonObject) => l.url === '/' + route)?.label ||
    doc?.title ||
    labels[route] ||
    route
  const now = new Date().getTime()
  const upcoming = (d: JsonObject) => Date.parse(d.date) >= now
  function cards(key: string, items: JsonObject[]) {
    if (!items.length) return <p>{t('Nothing scheduled yet.', 'Još nema objava.')}</p>
    if (key === 'concerts')
      return items.map((d) => (
        <a className="row" href={'/concerts/' + d.slug} key={d.id}>
          <small>{date(d.date, true)}</small>
          <strong>{d.city}</strong>
          {d.venue}
          <span>{d.state}</span>
          <ArrowUpRight />
        </a>
      ))
    return (
      <div className="gridbox">
        {items.map((d) => (
          <a className={'card ' + key} key={d.id} href={'/' + key + '/' + d.slug}>
            <div>
              {picture(d.image)}
              {key === 'videos' && <Play />}
            </div>
            <small>
              {[d.format || d.category?.title || d.category, d.date && date(d.date)]
                .filter(Boolean)
                .join(' / ')}
            </small>
            <h3>{d.title}</h3>
            {key === 'merchandise' ? price(d) : key === 'news' ? <p>{d.description}</p> : null}
          </a>
        ))}
      </div>
    )
  }
  const player = (d: JsonObject) => (
    <Player src={'https://www.youtube-nocookie.com/embed/' + youtube(d.youtube) + '?autoplay=1'}>
      {picture(d.image)}
    </Player>
  )
  async function block(b: JsonObject) {
    const kind = b.blockType,
      key = sections[kind]
    if (kind === 'hero')
      return (
        <section key={b.id} className="hero">
          {picture(b.image, true)}
          <div className="heroCopy">
            <small>{b.copy}</small>
            <h1>{b.heading}</h1>
            <div className="flex gap-3 flex-wrap">
              {b.links?.map((l: JsonObject, i: number) => (
                <a key={l.id} className={'btn ' + (i ? 'outlineBtn' : '')} href={safe(l.url)}>
                  {i ? <CalendarDays size={18} /> : <Play size={16} fill="currentColor" />}
                  {l.label}
                </a>
              ))}
            </div>
          </div>
          <a className="scroll" href="#content">
            <ArrowDown size={16} />
            {t('Scroll down', 'Dalje')}
          </a>
        </section>
      )
    let items: JsonObject[] = key
      ? b.items?.length
        ? b.items.filter((d: JsonObject) => d._status === 'published')
        : await records(routes[key])
      : []
    if (b.featuredOnly) items = items.filter((d) => d.featured)
    if (key === 'concerts') items = items.filter(upcoming)
    items = items.slice(
      0,
      b.limit || (kind === 'featuredVideo' || kind === 'featuredRelease' ? 1 : 3),
    )
    return (
      <section key={b.id} className="wrap">
        <div className="sectionTitle">
          <h2>{b.heading}</h2>
          {key && (
            <a className="link" href={'/' + key}>
              {t('View all', 'Prikaži sve')}
              <ArrowRight size={18} />
            </a>
          )}
        </div>
        {picture(b.image)}
        {b.copy && <p>{b.copy}</p>}
        {b.body && <RichText data={b.body} />}
        {key && (kind === 'featuredVideo' && items.length ? player(items[0]) : cards(key, items))}
        {kind === 'newsletter' && <Newsletter sr={sr} />}
        {links(b.links)}
      </section>
    )
  }
  async function view() {
    const { token } = await searchParams
    if (route === 'home')
      return (await Promise.all((doc?.layout || []).map(block))).map((node, i) => (
        <div key={i} id={i === 1 ? 'content' : undefined}>
          {node}
        </div>
      ))
    if (route === 'account') return <Account sr={sr} />
    if (route === 'cart') {
      const u = await viewer()
      return (
        <Checkout
          sr={sr}
          currency={s.currency}
          manual={s.manual}
          mock={process.env.NODE_ENV === 'development'}
          email={u?.email}
          addresses={u?.addresses?.map((a: JsonObject) => a.address) || []}
        />
      )
    }
    if (route === 'thanks') return <Receipt />
    if (route === 'contact')
      return (
        <div className="split">
          <div>
            {[s.email, s.booking, s.management].map((email, i) => (
              <p key={i}>
                {['General', 'Booking', 'Management'][i]}
                <br />
                <a href={'mailto:' + email}>{email}</a>
              </p>
            ))}
            {links(s.links)}
          </div>
          <Contact sr={sr} />
        </div>
      )
    if (special.includes(route))
      return (
        <Form action={route} label={heading}>
          <input type="hidden" name="token" value={token || ''} />
          {route === 'reset' && field('password', 'New password (10+)', 'password')}
        </Form>
      )
    if (!doc) {
      const all = await records(collection)
      return route === 'concerts' ? (
        <>
          <h2>{t('Upcoming', 'Predstojeći')}</h2>
          {cards(route, all.filter(upcoming))}
          <h2>{t('Past', 'Prethodni')}</h2>
          {cards(route, all.filter((d) => !upcoming(d)).reverse())}
        </>
      ) : (
        cards(route, all)
      )
    }
    const d = doc
    const schema = (
      {
        music: { '@type': 'MusicAlbum', byArtist: { '@type': 'MusicGroup', name: s.bandName } },
        news: { '@type': 'NewsArticle', headline: d.title, datePublished: d.date },
        concerts: {
          '@type': 'MusicEvent',
          startDate: d.date,
          location: { '@type': 'Place', name: d.venue, address: d.city },
        },
        merchandise: {
          '@type': 'Product',
          offers: { '@type': 'Offer', price: d.sale ?? d.price, priceCurrency: s.currency },
        },
      } as Record<string, object>
    )[route]
    return (
      <>
        {schema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                ...schema,
                name: d.title,
                image: d.image?.url ? new URL(d.image.url, origin).href : undefined,
                description: d.description,
              }).replace(/</g, '\\u003c'),
            }}
          />
        )}
        <div className="split">
          <div>{d.youtube ? player(d) : picture(d.image)}</div>
          <article>
            <small>
              {[
                d.format,
                d.date && date(d.date, !!d.city),
                d.author,
                d.photographer,
                d.category?.title || d.category,
                d.categories?.map((c: JsonObject) => c.title).join(', '),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
            {d.city && (
              <h3>
                {d.venue} · {d.city}, {d.country} · {d.state}
              </h3>
            )}
            <p>{d.description}</p>
            {d.body && <RichText data={d.body} />}
            {links(d.links)}
            {d.youtube && (
              <a className="link" href={safe(d.youtube)}>
                YouTube ↗
              </a>
            )}
            {d.tickets && d.state === 'scheduled' && (
              <a className="btn" href={safe(d.tickets)}>
                Tickets
              </a>
            )}
            {d.eventUrl && (
              <a className="link" href={safe(d.eventUrl)}>
                Event ↗
              </a>
            )}
            {d.tracks?.map((track: JsonObject, i: number) => (
              <div key={track.id} className="row">
                {i + 1}
                <strong>{track.title}</strong>
                {track.duration}
              </div>
            ))}
            <p>{d.credits}</p>
            {d.embed &&
              /^https:\/\/(open\.spotify\.com|embed\.music\.apple\.com|bandcamp\.com)\//.test(
                d.embed,
              ) && <Player src={d.embed}>Listen</Player>}
            {d.variants && (
              <>
                <h3>{price(d)}</h3>
                {d.available ? (
                  <Buy
                    id={Number(d.id)}
                    title={d.title}
                    price={d.sale ?? d.price}
                    variants={d.variants}
                    label={t('Add to cart', 'Dodaj u korpu')}
                  />
                ) : (
                  t('Unavailable', 'Nedostupno')
                )}
              </>
            )}
          </article>
        </div>
        <div className="gridbox">
          {d.photos?.map((photo: JsonObject) => (
            <Lightbox key={photo.id}>
              {picture(photo.image)}
              {photo.credit}
            </Lightbox>
          ))}
        </div>
        {route === 'bio' && (
          <div className="gridbox">
            {(await records('members')).map((m) => (
              <article key={m.id}>
                {picture(m.image)}
                <h3>{m.title}</h3>
                <small>
                  {m.active ? '' : 'Former · '}
                  {m.role}
                </small>
                <p>{m.description}</p>
                {links(m.links)}
              </article>
            ))}
          </div>
        )}
        {!slug && d.layout && (await Promise.all(d.layout.map(block)))}
      </>
    )
  }
  return (
    <>
      <header>
        <Link className="brand" href="/">
          {picture(header.logo || s.logo) || s.bandName}
        </Link>
        <Navigation
          active={route === 'home' ? '/' : '/' + route}
          links={header.links || []}
          sr={sr}
        />
      </header>
      <main className={route === 'home' ? '' : 'wrap inner'}>
        {route !== 'home' && <h1>{doc?.title || heading}</h1>}
        {await view()}
      </main>
      <footer>
        <strong>
          © {new Date().getFullYear()} {s.bandName}
        </strong>
        <p>{footer.copy}</p>
        <div>{links(footer.links)}</div>
      </footer>
    </>
  )
}
