const testClient = 'test-' + Date.now()
if (
  process.env.TEST_DB !== '/tmp/vever-dev-check.db' ||
  process.env.SITE_URL !== 'http://127.0.0.1:3100' ||
  process.env.PORT !== '3100'
)
  throw Error('Requires disposable dev server on port 3100')
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:' + (process.env.PORT || 3000)
const origin = process.env.SITE_URL || 'http://localhost:3000'
let cookie = ''
async function post(action, fields = {}, expected = 200) {
  const res = await fetch(base + '/action', {
    method: 'POST',
    headers: { origin, cookie, 'x-real-ip': testClient },
    body: new URLSearchParams({ action, ...fields }),
  })
  const result = await res.text()
  console.log(action, res.status, result.slice(0, 90))
  assert.equal(res.status, expected)
  if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
  return result
}
for (const key of ['orders', 'customers', 'subscribers', 'submissions', 'users'])
  assert.equal((await fetch(base + '/api/' + key)).status, 403)
const email = 'luka@example.com',
  password = 'NightTrain!2027'
await post('login', { email, password })
async function account() {
  return (await fetch(base + '/account', { headers: { cookie } })).text()
}
assert.match(await account(), /Dunavska/)
async function product() {
  return await (await fetch(base + '/api/products/1')).json()
}
const item = await product()
const variant = item.variants[0]
const line = { id: item.id, variant: variant.id, price: item.sale ?? item.price, qty: 1 }
const checkout = (lines, status) =>
  post(
    'checkout',
    {
      shipping: 'Luka, Dunavska 14, Novi Sad',
      currency: 'RSD',
      email,
      payment: 'manual',
      lines: JSON.stringify(lines),
    },
    status,
  )
await checkout([line, { ...line, price: 1 }], 400)
assert.equal((await product()).variants[0].stock, variant.stock)
const receipt = await checkout([line], 200)
assert.equal((await product()).variants[0].stock, variant.stock - 1)
const order = receipt.match(/#\d+/)[0]
assert.ok((await account()).replaceAll('<!-- -->', '').includes(order))
await post('logout')
await post('login', { email: 'mina@example.com', password })
assert.ok(!(await account()).replaceAll('<!-- -->', '').includes(order))
await post('logout')
await checkout([line], 200)
console.log('Access and checkout OK')
if (process.env.TEST_DB) {
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(process.env.TEST_DB, { readOnly: true })
  const address = 'test-' + Date.now() + '@example.com'
  const fields = { email: address, consent: 'on', preferences: 'News', name: 'Test' }
  await post('subscribe', fields)
  await post('subscribe', fields)
  const rows = () => db.prepare('SELECT state,token FROM subscribers WHERE email=?').all(address)
  assert.equal(rows().length, 1)
  const token = rows()[0].token
  await post('confirm', { token })
  assert.equal(rows()[0].state, 'confirmed')
  await post('unsubscribe', { token })
  assert.equal(rows()[0].state, 'unsubscribed')
  await post('confirm', { token }, 400)
  await post('contact', {
    email: address,
    subject: 'Booking',
    inquiry: 'Booking',
    website: '',
    name: 'Test',
    message: 'Test the website form',
  })
  await post('register', { email: address, name: 'Tester', password })
  await post('profile', { name: 'Tester', shipping: 'Updated test address' })
  assert.ok((await account()).includes('Updated test address'))
  await post('logout')
  await post('forgot', { email: address })
  const reset = db
    .prepare('SELECT reset_password_token FROM customers WHERE email=?')
    .get(address).reset_password_token
  await post('reset', { token: reset, password: password + 'new' })
  console.log('Forms and account OK')
}
