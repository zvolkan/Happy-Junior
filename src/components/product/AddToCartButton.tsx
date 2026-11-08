'use client'

import { useState } from 'react'
import { useCartStore, satirAnahtari, itemKey } from '@/store/cartStore'
import { toast } from 'react-hot-toast'
import Icon from '@/components/ui/Icon'
import type { Product, CartItem } from '@/lib/types'

interface AddToCartButtonProps {
  product: Product
  disabled?: boolean
  className?: string
  label?: string
  quantity?: number
  /** Bedenli üründe seçilen beden */
  variant?: CartItem['variant']
  /** Bedenli ürün beden seçilmeden tıklanırsa çağrılır */
  onBedenGerekli?: () => void
}

export default function AddToCartButton({
  product,
  disabled = false,
  className = '',
  label = 'Sepete Ekle',
  quantity = 1,
  variant,
  onBedenGerekli,
}: AddToCartButtonProps) {
  const addItem = useCartStore((s) => s.addItem)
  const items = useCartStore((s) => s.items)
  const [added, setAdded] = useState(false)
  const [ziplat, setZiplat] = useState(0)

  const handleClick = () => {
    if (disabled) return
    if ((product.variants?.length ?? 0) > 0 && !variant) {
      onBedenGerekli?.()
      return
    }
    const key = satirAnahtari(product.id, variant?.id)

    // Stok tavanına takılıp hiçbir şey eklenmediyse "eklendi" demek yanlış.
    // Örn. stoğu 3 olan üründen sepette zaten 3 varken butona basan kullanıcı
    // öncesinde başarı bildirimi görüyor, sepette değişiklik olmuyordu.
    const before = items.find((i) => itemKey(i) === key)?.quantity ?? 0
    addItem(product, quantity, variant)
    const after = useCartStore.getState().items.find((i) => itemKey(i) === key)?.quantity ?? 0

    if (after <= before) {
      toast.error(
        after === 0
          ? variant
            ? `${variant.label} bedeni şu anda stokta yok.`
            : 'Bu ürün şu anda stokta yok.'
          : `Stokta en fazla ${after} adet var, sepetinizde zaten o kadar mevcut.`,
      )
      return
    }

    toast.success(`${product.name}${variant ? ` (${variant.label})` : ''} sepete eklendi`)
    setAdded(true)
    setZiplat((n) => n + 1)
    window.dispatchEvent(new CustomEvent('sepet-eklendi'))
    setTimeout(() => setAdded(false), 2000)
  }

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      key={ziplat}
      className={`${className} ${added ? 'btn-eklendi' : ''} ${ziplat ? 'hj-bounce' : ''}`}
    >
      {added ? (
        <span className="btn-ok inline-flex items-center gap-1.5">
          <Icon name="onay" className="w-4 h-4" />
          Eklendi
        </span>
      ) : (
        label
      )}
    </button>
  )
}
