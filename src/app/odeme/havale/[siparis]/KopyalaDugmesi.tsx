'use client'

import { useState } from 'react'

/** IBAN ve sipariş numarası için küçük kopyala düğmesi */
export default function KopyalaDugmesi({ metin, etiket }: { metin: string; etiket: string }) {
  const [kopyalandi, setKopyalandi] = useState(false)
  return (
    <button
      type="button"
      aria-label={etiket}
      onClick={() => {
        navigator.clipboard?.writeText(metin).then(
          () => {
            setKopyalandi(true)
            window.setTimeout(() => setKopyalandi(false), 1500)
          },
          () => {},
        )
      }}
      className="rounded-full border border-ink/15 bg-white px-2.5 py-0.5 font-sans text-xs font-semibold text-ink/70 hover:border-brand-400 hover:text-brand-700"
    >
      {kopyalandi ? 'Kopyalandı' : 'Kopyala'}
    </button>
  )
}
