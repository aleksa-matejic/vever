import { db, viewer } from '@/data'
import { Form } from './client'
export function field(name: string, label = name, type = 'text', value?: string) {
  return (
    <label>
      {label}
      <input
        name={name}
        required
        type={type}
        minLength={type === 'password' ? 10 : 1}
        defaultValue={value}
      />
    </label>
  )
}
export function Newsletter({ sr }: { sr: boolean }) {
  return (
    <Form action="subscribe" label={sr ? 'Prijavi se' : 'Subscribe'}>
      {field('email', 'Email', 'email')}
      <input name="name" placeholder={sr ? 'Ime (opciono)' : 'Name (optional)'} />
      <select aria-label="Preferences" name="preferences">
        {['All', 'Music', 'Videos', 'Concerts', 'News', 'Merchandise'].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <label>
        <input type="checkbox" name="consent" required />{' '}
        {sr ? 'Želim novosti putem emaila' : 'Email me band updates'}
      </label>
    </Form>
  )
}
export function Contact({ sr }: { sr: boolean }) {
  return (
    <Form action="contact" label={sr ? 'Pošalji' : 'Send message'}>
      {field('name', sr ? 'Ime' : 'Name')}
      {field('email', 'Email', 'email')}
      {field('subject', sr ? 'Naslov' : 'Subject')}
      <select name="inquiry" aria-label="Inquiry">
        {['General', 'Booking', 'Press', 'Merchandise', 'Collaboration'].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <input hidden tabIndex={-1} name="website" autoComplete="off" />
      <label>
        {sr ? 'Poruka' : 'Message'}
        <textarea name="message" required minLength={5} />
      </label>
    </Form>
  )
}
export async function Account({ sr }: { sr: boolean }) {
  const user = await viewer()
  const email = field('email', 'Email', 'email'),
    pass = field('password', sr ? 'Lozinka (10+)' : 'Password (10+)', 'password')
  if (!user)
    return (
      <div className="gridbox">
        <Form action="login" label={sr ? 'Prijava' : 'Sign in'}>
          {email}
          {pass}
        </Form>
        <Form action="register" label={sr ? 'Registracija' : 'Register'}>
          {field('name', sr ? 'Ime' : 'Name')}
          {email}
          {pass}
        </Form>
        <Form action="forgot" label={sr ? 'Nova lozinka' : 'Request password reset'}>
          {email}
        </Form>
      </div>
    )
  const orders = (
    await (
      await db()
    ).find({
      collection: 'orders',
      where: { customer: { equals: user.id } },
      depth: 0,
      pagination: false,
    })
  ).docs
  return (
    <>
      <div className="split">
        <Form action="profile" label={sr ? 'Sačuvaj' : 'Save'}>
          {user.email}
          {field('name', sr ? 'Ime' : 'Name', 'text', user.name)}
          <label>
            {sr ? 'Adrese' : 'Addresses (one per line)'}
            <textarea
              name="shipping"
              defaultValue={user.addresses?.map((a: { address: string }) => a.address).join('\n')}
            />
          </label>
        </Form>
        <Form action="logout" label={sr ? 'Odjava' : 'Log out'} />
      </div>
      <h2>{sr ? 'Porudžbine' : 'Orders'}</h2>
      {orders.map((o) => (
        <p key={o.id}>
          #{o.id} ·{' '}
          {o.lines.map((l: { title: string; qty: number }) => l.title + ' × ' + l.qty).join(', ')} ·{' '}
          {o.total} {o.currency} · {o.state}
        </p>
      ))}
    </>
  )
}
