'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useCart } from '@/hooks/useCart'
import { useCartStore, itemKey } from '@/store/cartStore'
import { etkinBirimFiyat } from '@/lib/checkout'
import { formatPrice, cn } from '@/lib/utils'
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight, ArrowLeft, Package } from 'lucide-react'
import { KARGO_LIMIT as CARGO_THRESHOLD, calculateTotals } from '@/lib/checkout'
import { getFreshCartData } from '@/app/actions/cart'

export default function SepetPage() {
  const { items, removeItem, updateQuantity, getTotalPrice } = useCart()
  const hasHydrated = useCartStore((s) => s.hasHydrated)
  const syncWithServer = useCartStore((s) => s.syncWithServer)
  const syncedRef = useRef(false)

  // Sepeti sunucudaki güncel fiyat/stok ile tazele.
  // Sepet localStorage'da kalıcı olduğu için fiyat değişse bile eski fiyat
  // gösteriliyordu; ödeme ekranında farklı tutar çıkıyordu.
  useEffect(() => {
    if (!hasHydrated || syncedRef.current) return

    const ids = useCartStore.getState().items.map((i) => i.product.id)
    if (ids.length === 0) return

    syncedRef.current = true

    getFreshCartData(ids)
      .then((fresh) => {
        if (fresh.length === 0) return
        const { removed, priceChanged } = syncWithServer(fresh)

        if (removed.length > 0) {
          toast.error(
            removed.length === 1
              ? `${removed[0]} artık satışta değil, sepetinizden çıkarıldı.`
              : `${removed.length} ürün artık satışta değil, sepetinizden çıkarıldı.`,
            { duration: 6000 },
          )
        }
        if (priceChanged.length > 0) {
          toast(
            priceChanged.length === 1
              ? `${priceChanged[0]} ürününün fiyatı güncellendi.`
              : `${priceChanged.length} üründe fiyat güncellendi.`,
            { icon: 'ℹ️', duration: 6000 },
          )
        }
      })
      .catch(() => {
        /* sessiz geç — sepet yine de kullanılabilir */
      })
  }, [hasHydrated, syncWithServer])

  // Tutar hesabı tek kaynaktan (src/lib/checkout.ts) — ödeme sayfası ve sipariş
  // detayı da aynı fonksiyonu kullanır, böylece rakamlar birbirini tutar.
  const { subtotal, shippingFee: cargoFee, total } = calculateTotals(getTotalPrice())

  // localStorage okunana kadar iskelet göster — aksi hâlde sunucuda "Sepetiniz
  // boş" render edilip istemcide dolu sepete atlıyor (hydration uyumsuzluğu).
  if (!hasHydrated) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="container-main">
          <div className="h-8 w-40 bg-gray-200 rounded-lg skeleton mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-32 bg-white rounded-2xl border border-gray-200 skeleton" />
              ))}
            </div>
            <div className="h-64 bg-white rounded-2xl border border-gray-200 skeleton" />
          </div>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center px-4 overflow-hidden bg-neutral-950">
        {/* Hero ile aynı üç katmanlı zemin */}
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-neutral-900 to-stone-900" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(82,82,82,0.35),transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(120,113,108,0.2),transparent_55%)]" />

        <div className="relative z-10 w-full max-w-2xl text-center py-16">
          <div className="w-20 h-20 rounded-full border border-white/10 bg-white/[0.06] flex items-center justify-center mx-auto mb-6">
            <ShoppingCart className="w-9 h-9 text-white/35" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Sepetiniz boş</h1>
          <p className="text-white/60 text-sm mb-8 max-w-sm mx-auto">
            Henüz sepetinize ürün eklemediniz. Alışverişe başlamak için ürünlerimize göz atın.
          </p>

          <Link
            href="/urunler"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-brand-800 shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-50"
          >
            Alışverişe Başla →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Sepetim
            <span className="ml-2 text-base font-normal text-gray-400">
              ({items.length} ürün)
            </span>
          </h1>

        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.map((item) => {
              const price = etkinBirimFiyat(item.product.price, item.product.salePrice)
              const lineTotal = price * item.quantity
              const key = itemKey(item)
              // Bedenli satırda tavan bedenin stoğu
              const satirStok = item.variant ? item.variant.stock : item.product.stock
              return (
                <div
                  key={key}
                  className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex gap-4"
                >
                  {/* Image placeholder */}
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gray-100 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {item.product.images?.[0] ? (
                      <img
                        src={item.product.images[0].url}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-8 h-8 text-gray-300" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 text-sm truncate">
                          {item.product.name}
                        </h3>
                        {item.variant && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            Beden: <span className="font-semibold text-gray-700">{item.variant.label}</span>
                          </p>
                        )}
                        <p className="text-sm font-medium text-brand-600 mt-1">
                          {formatPrice(price)}
                          {item.product.salePrice && (
                            <span className="ml-2 text-xs text-gray-500 line-through font-normal">
                              {formatPrice(item.product.price)}
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        onClick={() => removeItem(key)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                        aria-label="Ürünü kaldır"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Quantity + Line total */}
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center gap-1 border border-gray-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() =>
                            item.quantity > 1
                              ? updateQuantity(key, item.quantity - 1)
                              : removeItem(key)
                          }
                          className="p-2 hover:bg-gray-50 transition-colors"
                          aria-label="Azalt"
                        >
                          <Minus className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                        <span className="px-3 text-sm font-semibold text-gray-900 min-w-[2rem] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            item.quantity < satirStok
                              ? updateQuantity(key, item.quantity + 1)
                              : undefined
                          }
                          disabled={item.quantity >= satirStok}
                          className="p-2 hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label="Artır"
                        >
                          <Plus className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                      </div>
                      <p className="text-sm font-bold text-gray-900">
                        {formatPrice(lineTotal)}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}

            {/* Continue shopping */}
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-sm text-brand-600 hover:text-brand-500 font-medium transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Alışverişe Devam Et
              </Link>
            </div>
          </div>

          {/* Order Summary */}
          <div className="space-y-4">
            {/* Summary */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <h3 className="text-base font-bold text-gray-900 mb-4">Sipariş Özeti</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Ara Toplam</span>
                  <span className="font-medium text-gray-900">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Kargo</span>
                  <span
                    className={cn(
                      'font-medium',
                      cargoFee === 0 ? 'text-green-600' : 'text-gray-900'
                    )}
                  >
                    {cargoFee === 0 ? 'Ücretsiz' : formatPrice(cargoFee)}
                  </span>
                </div>
                {subtotal < CARGO_THRESHOLD && (
                  <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
                    <span className="font-semibold">{formatPrice(CARGO_THRESHOLD - subtotal)}</span> daha ekleyin, kargo ücretsiz olsun!
                  </div>
                )}
                <div className="border-t border-gray-100 pt-3 flex justify-between items-baseline">
                  <div>
                    <span className="font-bold text-gray-900">Toplam</span>
                    <span className="block text-xs text-gray-400 font-normal">KDV dahil</span>
                  </div>
                  {/* Sabit mavi yerine marka rengi: ALB Tarım (yeşil) ürünü sepetteyken
                      de mavi çıkıyordu. */}
                  <span className="font-bold text-lg text-brand-600">{formatPrice(total)}</span>
                </div>
              </div>

              <Link
                href="/odeme"
                className="mt-5 w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm"
              >
                Siparişi Tamamla
                <ArrowRight className="w-4 h-4" />
              </Link>

              <p className="text-xs text-gray-400 text-center mt-3">
                Güvenli ödeme ile korunan alışveriş
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
