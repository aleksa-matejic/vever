'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap">
      Unable to load this page. <button onClick={reset}>Try again</button>
    </main>
  )
}
