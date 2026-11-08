'use client'

import { useState } from 'react'
import AddToCartButton from './AddToCartButton'
import type { Product } from '@/lib/types'

interface Props {
  product: Product
  className?: string
}

/**
 * Ürün detayı: beden seçimi + adet + sepete ekle.
 *
 * Bedenli üründe beden seçilmeden sepete eklenmez; tıklanırsa beden alanı
 * sallanıp uyarı gösterilir. Tükenen beden listede kalır ama seçilemez —
 * müşteri hangi bedenlerin bittiğini görsün.
 */
export default function QuantityAddToCart({ product, className = '' }: Props) {
  const bedenler = product.variants ?? []
  const bedenli = bedenler.length > 0
  const [bedenId, setBedenId] = useState<string | null>(() => {
    // Tek beden varsa ve stoktaysa baştan seçili gelsin
    const stokta = bedenler.filter((b) => b.stock > 0)
    return bedenler.length === 1 && stokta.length === 1 ? stokta[0].id : null
  })
  const [uyari, setUyari] = useState(false)
  const [salla, setSalla] = useState(0)

  const beden = bedenler.find((b) => b.id === bedenId) ?? null
  const stok = bedenli ? (beden ? beden.stock : Math.max(0, ...bedenler.map((b) => b.stock))) : product.stock
  const max = Number.isFinite(stok) ? Math.max(0, stok) : 99
  const [quantity, setQuantity] = useState(1)

  const clamp = (value: number) => Math.min(Math.max(1, value), Math.max(1, max))
  const outOfStock = max === 0

  return (
    <div className="flex flex-1 flex-col gap-4">
      {bedenli && (
        <fieldset key={salla} className={salla ? 'hj-salla' : ''}>
          <legend className="mb-2 text-sm font-bold text-ink">
            Beden / Yaş
            {beden && <span className="ml-2 font-normal text-ink/60">{beden.label}</span>}
          </legend>
          <div className="flex flex-wrap gap-2">
            {bedenler.map((b) => {
              const tukendi = b.stock === 0
              const secili = b.id === bedenId
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={tukendi}
                  aria-pressed={secili}
                  onClick={() => {
                    setBedenId(b.id)
                    setUyari(false)
                    setQuantity((q) => Math.min(q, Math.max(1, b.stock)))
                  }}
                  className={`min-w-[3.25rem] rounded-full border-2 px-3.5 py-2 text-sm font-bold transition-colors ${
                    secili
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : tukendi
                        ? 'cursor-not-allowed border-ink/10 text-ink/30 line-through'
                        : 'border-ink/15 bg-white text-ink hover:border-brand-400'
                  }`}
                  title={tukendi ? 'Tükendi' : b.stock <= 3 ? `Son ${b.stock} adet` : undefined}
                >
                  {b.label}
                </button>
              )
            })}
          </div>
          {uyari && (
            <p role="alert" className="mt-2 text-sm font-semibold text-brand-700">
              Lütfen önce beden seçin.
            </p>
          )}
          {beden && beden.stock > 0 && beden.stock <= 3 && (
            <p className="mt-2 text-sm text-ink/60">Bu bedenden son {beden.stock} adet.</p>
          )}
        </fieldset>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        {/* Mobilde kutu tam genişlik oluyor; justify-between olmadan −/+ sola
            sıkışıp sağda ~200px boşluk kalıyordu. */}
        <div className="flex items-center justify-between sm:justify-start border-2 border-ink rounded-full overflow-hidden shrink-0 self-stretch sm:self-auto bg-white">
          <button
            type="button"
            onClick={() => setQuantity((q) => clamp(q - 1))}
            disabled={outOfStock || quantity <= 1}
            aria-label="Adedi azalt"
            className="px-4 py-3.5 text-lg font-bold text-ink hover:bg-brand-50 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            −
          </button>

          <label htmlFor="urun-adet" className="sr-only">
            Adet
          </label>
          <input
            id="urun-adet"
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.max(1, max)}
            value={quantity}
            disabled={outOfStock}
            onChange={(e) => setQuantity(clamp(Number(e.target.value) || 1))}
            className="w-14 text-center font-extrabold text-ink border-0 focus:ring-0 focus:outline-none disabled:opacity-40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />

          <button
            type="button"
            onClick={() => setQuantity((q) => clamp(q + 1))}
            disabled={outOfStock || quantity >= max}
            aria-label="Adedi artır"
            className="px-4 py-3.5 text-lg font-bold text-ink hover:bg-brand-50 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            +
          </button>
        </div>

        <AddToCartButton
          product={product}
          quantity={quantity}
          variant={beden ? { id: beden.id, label: beden.label, stock: beden.stock } : undefined}
          onBedenGerekli={() => {
            setUyari(true)
            setSalla((n) => n + 1)
          }}
          disabled={outOfStock}
          label={outOfStock ? 'Tükendi' : 'Sepete Ekle'}
          className={className}
        />
      </div>
    </div>
  )
}
