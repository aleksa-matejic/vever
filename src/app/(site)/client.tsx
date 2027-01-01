'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Menu, X, UserRound, ShoppingBag, Play, Minus, Plus } from 'lucide-react'
import { safe } from '@/core'
type Line = {
  id: number
  title: string
  variant: string
  option: string
  qty: number
  price: number
}
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn)
  return () => window.removeEventListener('storage', fn)
}
function useCart(): Line[] {
  return JSON.parse(
    useSyncExternalStore(
      subscribe,
      () => localStorage.cart || '[]',
      () => '[]',
    ),
  )
}
function save(lines: Line[]) {
  localStorage.cart = JSON.stringify(lines.filter((l) => l.qty > 0))
  window.dispatchEvent(new Event('storage'))
}
export function Navigation({
  links,
  sr,
  active,
}: {
  links: { url: string; label: string }[]
  sr: boolean
  active: string
}) {
  const [open, set] = useState(false)
  const lines = useCart()
  return (
    <>
      <nav className={open ? 'open' : ''}>
        {links.map((l) => (
          <a key={l.url} href={safe(l.url)} aria-current={l.url === active ? 'page' : undefined}>
            {l.label}
          </a>
        ))}
      </nav>
      <div className="tools">
        <button
          onClick={() => {
            document.cookie =
              'lang=' + (sr ? 'en' : 'sr') + '; path=/; max-age=31536000; SameSite=Lax'
            location.reload()
          }}
        >
          {sr ? 'EN' : 'SR'}
        </button>
        <Link href="/account" aria-label="Account">
          <UserRound />
        </Link>
        <Link href="/cart" aria-label="Cart">
          <ShoppingBag />
          <sup>{lines.reduce((a, b) => a + b.qty, 0)}</sup>
        </Link>
        <button
          className="toggle"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </>
  )
}
export function Form({
  action,
  label,
  children,
}: {
  action: string
  label: string
  children?: ReactNode
}) {
  const router = useRouter()
  const [message, set] = useState(''),
    [busy, wait] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget,
          data = new FormData(form)
        data.set('action', action)
        wait(true)
        try {
          const res = await fetch('/action', { method: 'POST', body: data })
          const result = await res.json()
          set(result.error || result.message)
          if (res.ok) {
            if (action === 'checkout') {
              sessionStorage.order = result.message
              save([])
              router.push('/thanks')
            } else if (result.go) location.assign(result.go)
            else form.reset()
          }
        } catch {
          set('Connection error. Please try again.')
        } finally {
          wait(false)
        }
      }}
    >
      {children}
      <button className="btn" disabled={busy}>
        {busy ? '…' : label}
      </button>
      <output aria-live="polite">{message}</output>
    </form>
  )
}
type Variant = { id: string; option: string; stock: number }
export function Buy({
  id,
  title,
  variants,
  price,
  label,
}: {
  id: number
  title: string
  variants: Variant[]
  price: number
  label: string
}) {
  const lines = useCart()
  const router = useRouter()
  const [choice, set] = useState(variants.find((v) => v.stock > 0))
  return choice ? (
    <div className="stack">
      <select
        aria-label="Variant"
        value={choice.id}
        onChange={(e) => set(variants.find((v) => v.id === e.target.value))}
      >
        {variants.map((v) => (
          <option disabled={!v.stock} key={v.id} value={v.id}>
            {v.option} · {v.stock}
          </option>
        ))}
      </select>
      <button
        className="btn"
        onClick={() => {
          const found = lines.find((l) => l.variant === choice.id && l.id === id)
          if (found) {
            found.qty = Math.min(choice.stock, found.qty + 1)
            found.price = price
          } else lines.push({ id, title, qty: 1, variant: choice.id, option: choice.option, price })
          save(lines)
          router.push('/cart')
        }}
      >
        {label}
      </button>
    </div>
  ) : (
    <p>Sold out</p>
  )
}
export function Checkout({
  currency,
  manual,
  mock,
  email,
  addresses,
  sr,
}: {
  currency: string
  manual: boolean
  mock: boolean
  email?: string
  addresses: string[]
  sr: boolean
}) {
  const lines = useCart()
  if (!lines.length)
    return (
      <Link href="/merchandise">
        {sr ? 'Korpa je prazna. Prodavnica →' : 'Empty cart. Browse merchandise →'}
      </Link>
    )
  return (
    <>
      {lines.map((l, i) => (
        <div className="row" key={i}>
          <strong>
            {l.title} · {l.option}
          </strong>
          <button
            aria-label="Decrease"
            onClick={() => {
              save(lines.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)))
            }}
          >
            <Minus />
          </button>
          {l.qty}
          <button
            aria-label="Increase"
            onClick={() => {
              save(lines.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))
            }}
          >
            <Plus />
          </button>
          {l.price * l.qty} {currency}
        </div>
      ))}
      <h3>
        {sr ? 'Ukupno' : 'Total'} · {lines.reduce((a, l) => a + l.price * l.qty, 0)} {currency}
      </h3>
      <Form action="checkout" label={sr ? 'Poruči' : 'Place order'}>
        <input name="lines" type="hidden" value={JSON.stringify(lines)} />
        <input type="hidden" name="currency" value={currency} />
        <label>
          Email
          <input name="email" type="email" required defaultValue={email} readOnly={!!email} />
        </label>
        <label>
          {sr ? 'Ime i adresa' : 'Full name and shipping address'}
          <input
            name="shipping"
            list="addresses"
            required
            minLength={8}
            defaultValue={addresses[0]}
          />
        </label>
        <datalist id="addresses">
          {addresses.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </datalist>
        <select name="payment" aria-label="Payment" required>
          {manual && (
            <option value="manual">{sr ? 'Uplata na račun' : 'Manual bank transfer'}</option>
          )}
          {mock && <option value="mock">Mock payment</option>}
        </select>
      </Form>
    </>
  )
}
export function Receipt() {
  return (
    <p>
      {useSyncExternalStore(
        subscribe,
        () => sessionStorage.order || '',
        () => '',
      )}
    </p>
  )
}
export function Player({ src, children }: { src: string; children: ReactNode }) {
  const [play, set] = useState(false)
  return play ? (
    <iframe title="Player" src={src} allow="autoplay; fullscreen" />
  ) : (
    <button className="player" onClick={() => set(true)}>
      {children}
      <Play fill="white" />
      Play
    </button>
  )
}
export function Lightbox({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button onClick={() => ref.current?.showModal()}>{children}</button>
      <dialog ref={ref} onClick={() => ref.current?.close()}>
        <button aria-label="Close">
          <X />
        </button>
        {children}
      </dialog>
    </>
  )
}
