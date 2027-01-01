import { createLocalReq, logoutOperation } from 'payload'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db, origin, settings, viewer } from '@/data'
import { email, contact, subscription, cart, reserve, paymentMethod } from '@/core'
const resetRequests = new Map<string, number>()
const rates = new Map<string, number[]>()
export async function POST(req: Request) {
  if (req.headers.get('origin') !== origin) return new Response(null, { status: 403 })
  const ip = req.headers.get('x-real-ip') || 'local'
  const now = Date.now()
  if (rates.size > 1000)
    for (const [key, times] of rates) if (now - times[times.length - 1] >= 60000) rates.delete(key)
  if (resetRequests.size > 1000)
    for (const [key, time] of resetRequests) if (now - time >= 60000) resetRequests.delete(key)
  const hits = (rates.get(ip) || []).filter((t) => now - t < 60000)
  if (hits.length >= 20) return Response.json({ error: 'Please wait a minute.' }, { status: 429 })
  rates.set(ip, [...hits, now])
  const ok = (message: string, go?: string) => NextResponse.json({ message, go })
  let checkout = false
  try {
    const f = Object.fromEntries(await req.formData())
    const p = await db()
    const send = async (to: string, subject: string, text: string) => {
      if (process.env.NODE_ENV === 'production' && !process.env.RESEND_API_KEY)
        throw Error('Missing Resend')
      await p.sendEmail({ to, subject, text })
    }
    const password = () => z.string().min(10).max(128).parse(f.password)
    const address = () => z.string().trim().min(8).max(400).parse(f.shipping)
    switch (f.action) {
      case 'contact': {
        const { name, email, subject, message, inquiry } = contact.parse(f)
        await p.create({
          collection: 'submissions',
          data: { name, email, subject, message, inquiry },
        })
        await send(
          process.env.CONTACT_TO || (await settings()).email,
          'Website inquiry',
          [name, email, inquiry, subject, message].join('\n'),
        )
        return ok('Message sent. Thank you!')
      }
      case 'subscribe': {
        const data = subscription.parse(f)
        const existing = (
          await p.find({ collection: 'subscribers', where: { email: { equals: data.email } } })
        ).docs[0]
        const sub =
          existing ||
          (await p.create({
            collection: 'subscribers',
            data: { ...data, consent: 'Website opt-in ' + new Date().toISOString() },
          }))
        await send(
          data.email,
          'Vever mailing list',
          `Confirm: ${origin}/confirm?token=${sub.token}\nUnsubscribe: ${origin}/unsubscribe?token=${sub.token}`,
        )
        return ok('Check your inbox to confirm.')
      }
      case 'confirm':
      case 'unsubscribe': {
        const token = z.uuid().parse(f.token)
        const sub = (
          await p.find({ collection: 'subscribers', where: { token: { equals: token } } })
        ).docs[0]
        if (!sub) throw Error()
        await p.update({
          collection: 'subscribers',
          id: sub.id,
          data:
            f.action === 'confirm'
              ? { state: 'confirmed' }
              : { state: 'unsubscribed', token: randomUUID() },
        })
        return ok('Subscription updated.', '/')
      }
      case 'forgot': {
        const key = email.parse(f.email)
        if (now - (resetRequests.get(key) || 0) < 60000)
          return ok('If registered, check your inbox.')
        resetRequests.set(key, now)
        await p.forgotPassword({
          collection: 'customers',
          data: { email: email.parse(f.email) },
          overrideAccess: true,
        })
        return ok('If registered, check your inbox.')
      }
      case 'reset':
        await p.resetPassword({
          collection: 'customers',
          overrideAccess: true,
          data: { token: z.string().min(20).parse(f.token), password: password() },
        })
        return ok('Password changed.', '/account')
      case 'logout': {
        const token = (await cookies()).get('customer')?.value
        const { user } = await p.auth({ headers: new Headers({ Authorization: 'JWT ' + token }) })
        if (user?.collection === 'customers')
          await logoutOperation({
            collection: p.collections.customers,
            req: await createLocalReq({ user }, p),
          })
        const res = ok('Signed out', '/account')
        res.cookies.delete('customer')
        return res
      }
      case 'register':
      case 'login': {
        const data = { email: email.parse(f.email), password: password() }
        if (f.action === 'register')
          await p.create({
            collection: 'customers',
            data: { ...data, name: z.string().trim().min(1).max(100).parse(f.name) },
          })
        const { token } = await p.login({ collection: 'customers', data, overrideAccess: true })
        if (!token) throw Error()
        const res = ok('Welcome', '/account')
        res.cookies.set('customer', token, {
          httpOnly: true,
          sameSite: 'lax',
          secure: origin.startsWith('https'),
          path: '/',
        })
        return res
      }
      case 'profile': {
        const user = await viewer()
        if (!user) throw Error()
        const addresses = z
          .string()
          .max(3000)
          .parse(f.shipping)
          .split('\n')
          .filter(Boolean)
          .map((address) => ({ address }))
        await p.update({
          collection: 'customers',
          id: user.id,
          data: { addresses, name: z.string().trim().min(1).max(120).parse(f.name) },
        })
        return ok('Saved.', '/account')
      }
      case 'checkout': {
        checkout = true
        const lines = cart.parse(JSON.parse(String(f.lines)))
        const user = await viewer(),
          s = await settings()
        const buyer = email.parse(user?.email || f.email),
          shipping = address()
        const payment = paymentMethod(f.payment, s.manual, process.env.NODE_ENV === 'development')
        if (f.currency !== s.currency) throw Error()
        const transactionID = await p.db.beginTransaction()
        if (!transactionID) throw Error()
        const request = { transactionID }
        let total = 0,
          order
        try {
          const items = []
          for (const line of lines) {
            const product = await p.findByID({
              collection: 'products',
              id: line.id,
              depth: 0,
              overrideAccess: false,
              req: request,
            })
            total += reserve(product as unknown as Parameters<typeof reserve>[0], line)
            items.push({
              ...line,
              title: product.title,
              option: product.variants.find((v: { id: string }) => v.id === line.variant).option,
            })
            await p.update({
              collection: 'products',
              id: product.id,
              data: { variants: product.variants },
              req: request,
            })
          }
          if (!Number.isSafeInteger(total)) throw Error()
          order = await p.create({
            collection: 'orders',
            req: request,
            data: {
              email: buyer,
              shipping,
              customer: user?.id,
              lines: items,
              total: total / 100,
              currency: s.currency,
              ...payment,
            },
          })
          await p.db.commitTransaction(transactionID)
        } catch (e) {
          await p.db.rollbackTransaction(transactionID)
          throw e
        }
        const message = `Order #${order.id} confirmed · ${total / 100} ${s.currency}. ${f.payment === 'manual' ? s.instructions || '' : ''}`
        await send(buyer, 'Order confirmation', message).catch(() =>
          console.error('Order email failed', order.id),
        )
        return ok(message)
      }
    }
  } catch {
    return Response.json(
      {
        error: checkout
          ? 'Check your address, prices and availability.'
          : 'Please check your details and try again.',
      },
      { status: 400 },
    )
  }
  return new Response(null, { status: 400 })
}
