import { z } from 'zod'
export const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase())
const short = z.string().trim().min(1).max(120)
export const contact = z.object({
  name: short,
  email,
  subject: short,
  inquiry: z.enum(['Booking', 'General', 'Press', 'Merchandise', 'Collaboration']),
  message: z.string().trim().min(5).max(4000),
  website: z.literal(''),
})
export const subscription = z.object({
  email,
  name: z.string().max(120),
  preferences: z.string().max(200),
  consent: z.literal('on'),
})
export const cart = z
  .array(
    z.object({
      id: z.number().int().positive(),
      variant: short,
      qty: z.number().int().min(1).max(50),
      price: z.number().nonnegative(),
    }),
  )
  .min(1)
  .max(40)
export function reserve(
  product: {
    price: number
    sale?: number
    available: boolean
    variants: { id: string; stock: number }[]
  },
  line: z.infer<typeof cart>[number],
) {
  const option = product.variants.find((v) => v.id === line.variant)
  const price = product.sale ?? product.price
  if (
    !product.available ||
    !option ||
    option.stock < line.qty ||
    line.price !== price ||
    !Number.isSafeInteger(Math.round(price * 100)) ||
    Math.abs(Math.round(price * 100) - price * 100) > 1e-6
  )
    throw Error('Stock or price changed')
  option.stock -= line.qty
  return Math.round(price * 100) * line.qty
}
export function safe(url?: string) {
  return url && /^(https?:\/\/|\/(?![\/\\])|mailto:)/i.test(url) ? url : '#'
}
export function youtube(url: string) {
  return url?.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1]
}

export function paymentMethod(method: unknown, manual: boolean, development: boolean) {
  if (method === 'manual' && manual) return { payment: 'manual', state: 'pending' }
  if (method === 'mock' && development) return { payment: 'mock', state: 'paid' }
  throw Error('Payment unavailable')
}
