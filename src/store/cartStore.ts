import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Product, CartItem } from '@/lib/types'
import { etkinBirimFiyat } from '@/lib/checkout'

/**
 * Sepet satırının kimliği. Bedenli üründe her beden ayrı satırdır
 * ("ürün::beden"); bedensiz üründe yalnızca ürün kimliği — böylece eski
 * sepetler ve ürün kimliğiyle çağıran yerler aynen çalışır.
 */
export function satirAnahtari(productId: string, variantId?: string | null): string {
  return variantId ? `${productId}::${variantId}` : productId
}

export function itemKey(item: Pick<CartItem, 'product' | 'variant'>): string {
  return satirAnahtari(item.product.id, item.variant?.id)
}

/**
 * Bir satırın sepete eklenebilecek azami adedi: bedenliyse bedenin stoğu,
 * değilse ürünün stoğu. Stok bilgisi yoksa sınır uygulanmaz; 0 ise eklenemez.
 */
function stockCap(product: Product, variant?: CartItem['variant']): number {
  const stok = variant ? variant.stock : product.stock
  if (typeof stok !== 'number' || Number.isNaN(stok)) return Infinity
  return Math.max(0, stok)
}

/** Sunucudan gelen güncel ürün bilgisi (bkz. actions/cart.ts) */
export type TazeUrun = {
  id: string
  price: number
  salePrice?: number
  stock: number
  isActive: boolean
  variants: { id: string; label: string; stock: number }[]
}

interface CartState {
  items: CartItem[]
  /** localStorage'dan okuma tamamlandı mı — SSR uyumsuzluğunu önlemek için */
  hasHydrated: boolean
  setHydrated: () => void
  /** Sunucudan gelen güncel fiyat/stok ile sepeti tazeler */
  syncWithServer: (fresh: TazeUrun[]) => { removed: string[]; priceChanged: string[] }
  /** Bedenli üründe `variant` zorunlu; verilmezse satır eklenmez. */
  addItem: (product: Product, quantity?: number, variant?: CartItem['variant']) => void
  /** `key`: itemKey(satır) — bedensiz üründe ürün kimliği de olur */
  removeItem: (key: string) => void
  updateQuantity: (key: string, quantity: number) => void
  clearCart: () => void
  totalAmount: () => number
  itemCount: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      hasHydrated: false,

      setHydrated: () => set({ hasHydrated: true }),

      /**
       * Sepetteki ürünlerin fiyat ve stok bilgisini sunucudakiyle günceller.
       *
       * Sepet localStorage'da kalıcı olduğu için fiyat değişse bile eski fiyat
       * gösteriliyordu; kullanıcı 100 TL görüp ödeme ekranında 150 TL ile
       * karşılaşıyordu. Artık sepet açılışında tazeleniyor.
       */
      syncWithServer: (fresh) => {
        const byId = new Map(fresh.map((f) => [f.id, f]))
        const removed: string[] = []
        const priceChanged: string[] = []

        set((state) => ({
          items: state.items.flatMap((item) => {
            const server = byId.get(item.product.id)
            const etiket = item.variant ? `${item.product.name} (${item.variant.label})` : item.product.name

            // Sunucuda yok veya satıştan kaldırılmış → sepetten çıkar
            if (!server || !server.isActive || server.stock === 0) {
              removed.push(etiket)
              return []
            }

            // Bedenli satır: beden kaldırılmış ya da tükenmişse çıkar. Ürün
            // sonradan bedenli hâle getirildiyse bedensiz satır da çıkar —
            // sunucu beden seçilmemiş siparişi kabul etmez.
            const bedenler = server.variants ?? []
            const beden = item.variant ? bedenler.find((v) => v.id === item.variant!.id) : null
            if ((item.variant && (!beden || beden.stock === 0)) || (!item.variant && bedenler.length > 0)) {
              removed.push(etiket)
              return []
            }
            const satirStok = beden ? beden.stock : server.stock

            // Ortak kural (bkz. lib/checkout.ts): sıfır indirimli fiyat
            // geçerli sayılmıyor. Burada `??` kullanılıyordu ve aynı ürün için
            // sepet deposunun iki ayrı yeri farklı fiyat hesaplıyordu.
            const oldPrice = etkinBirimFiyat(item.product.price, item.product.salePrice)
            const newPrice = etkinBirimFiyat(server.price, server.salePrice)
            if (Math.abs(oldPrice - newPrice) > 0.001) priceChanged.push(item.product.name)

            return [
              {
                ...item,
                quantity: Math.min(item.quantity, satirStok),
                variant: beden ? { id: beden.id, label: beden.label, stock: beden.stock } : undefined,
                product: {
                  ...item.product,
                  price: server.price,
                  salePrice: server.salePrice,
                  stock: server.stock,
                  variants: bedenler,
                },
              },
            ]
          }),
        }))

        return { removed, priceChanged }
      },

      addItem: (product: Product, quantity: number = 1, variant?: CartItem['variant']) => {
        set((state) => {
          // Bedenli ürün beden seçilmeden sepete girmez
          if ((product.variants?.length ?? 0) > 0 && !variant) return state

          // Stok tavanı: sepete stoktan fazlası eklenemesin.
          // DİKKAT: stok 0 ise limit de 0'dır. Daha önce `stock > 0 ? stock : Infinity`
          // yazıldığı için tükenmiş ürün SINIRSIZ eklenebiliyordu.
          const stockLimit = stockCap(product, variant)

          if (stockLimit === 0) return state // tükenmiş ürün sepete girmez

          const key = satirAnahtari(product.id, variant?.id)
          const existing = state.items.find((i) => itemKey(i) === key)

          if (existing) {
            const nextQuantity = Math.min(existing.quantity + quantity, stockLimit)
            return {
              items: state.items.map((i) =>
                itemKey(i) === key ? { ...i, product, variant, quantity: nextQuantity } : i
              ),
            }
          }

          return {
            items: [...state.items, { product, variant, quantity: Math.min(quantity, stockLimit) }],
          }
        })
      },

      removeItem: (key: string) => {
        set((state) => ({
          items: state.items.filter((i) => itemKey(i) !== key),
        }))
      },

      updateQuantity: (key: string, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(key)
          return
        }
        set((state) => ({
          items: state.items.map((i) => {
            if (itemKey(i) !== key) return i
            const stockLimit = stockCap(i.product, i.variant)
            return { ...i, quantity: Math.max(1, Math.min(quantity, stockLimit || 1)) }
          }),
        }))
      },

      clearCart: () => {
        set({ items: [] })
      },

      totalAmount: () => {
        // İndirimli fiyat varsa o kullanılır. Eskiden burası her zaman `price`
        // okuduğu için sepet satırları indirimli fiyatı gösterirken ara toplam
        // indirimsiz hesaplanıyor ve iki rakam tutmuyordu.
        return get().items.reduce((sum, item) => {
          const unitPrice =
            etkinBirimFiyat(item.product.price, item.product.salePrice)
          return sum + unitPrice * item.quantity
        }, 0)
      },

      itemCount: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0)
      },
    }),
    {
      name: 'happyjunior-cart',
      // Yalnızca sepet içeriği saklanır; fonksiyonlar ve hydration bayrağı değil
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => state?.setHydrated(),
      // createJSONStorage, localStorage'a yalnızca tarayıcı ortamında erişir;
      // SSR sırasında window.localStorage undefined hatası vermez.
      storage: createJSONStorage(() => localStorage),
    }
  )
)
