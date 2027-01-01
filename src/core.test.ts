import test from 'node:test'
import assert from 'node:assert/strict'
import { cart, reserve, subscription, contact, safe, paymentMethod } from './core'
const line = { id: 1, variant: 'M', qty: 2, price: 1500 }
test('discounted totals, cumulative stock and tampering', () => {
  const product = { price: 1800, sale: 1500, available: true, variants: [{ id: 'M', stock: 3 }] }
  assert.throws(() => reserve(product, { ...line, price: 1 }))
  assert.throws(() => reserve(product, { ...line, variant: 'X' }))
  assert.equal(reserve(product, line), 300000)
  assert.throws(() => reserve(product, line))
  assert.equal(product.variants[0].stock, 1)
  for (const qty of [-1, 0, 0.5, 51]) assert.throws(() => cart.parse([{ ...line, qty }]))
})
test('newsletter requires consent and normalizes emails', () => {
  const row = { email: 'HELLO@example.com', name: '', preferences: 'Music' }
  assert.throws(() => subscription.parse(row))
  assert.equal(subscription.parse({ ...row, consent: 'on' }).email, 'hello@example.com')
})
test('contact rejects spam, invalid email and empty messages', () => {
  const row = {
    name: 'Ana',
    subject: 'Gig',
    email: 'ana@example.com',
    message: 'Can we book a show?',
    inquiry: 'Booking',
    website: '',
  }
  assert.ok(contact.safeParse(row).success)
  for (const bad of [{ website: 'spam' }, { email: 'x' }, { message: '   ' }, { inquiry: 'junk' }])
    assert.throws(() => contact.parse({ ...row, ...bad }))
  assert.equal(safe('javascript:alert(1)'), '#')
})

test('mock payments only work in development', () => {
  assert.throws(() => paymentMethod('mock', true, false))
  assert.throws(() => paymentMethod('manual', false, true))
  assert.equal(paymentMethod('mock', false, true).state, 'paid')
  assert.equal(paymentMethod('manual', true, false).state, 'pending')
})
