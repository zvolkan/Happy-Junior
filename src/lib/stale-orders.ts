import { prisma } from '@/lib/db'
import { appendOrderNote } from '@/lib/order-note'
import { restoreStock } from '@/lib/stock'
import { HAVALE_ODEME_SURESI_SAAT } from '@/lib/checkout'
import { notifyOrderCancelled } from '@/lib/email/notify'
import type { Prisma } from '@prisma/client'

/**
 * Ödemesi yarım kalmış siparişlerin temizliği.
 *
 * NEDEN AYRI BİR DOSYA: bu fonksiyon eskiden `src/app/actions/orders.ts`
 * içindeydi ve `userId`'yi parametre olarak alıyordu. O dosya `'use server'`
 * ile başladığı için fonksiyon tarayıcıdan çağrılabilir bir uç noktaydı ve
 * hiçbir doğrulama yapmıyordu — yani bir kullanıcının kimliğini bilen biri
 * başkasının bekleyen siparişlerini iptal edebiliyordu. Aynı dosyadaki diğer
 * bütün fonksiyonlar `getAuthUser()` ile başlıyor; bu ikisi gözden kaçmış.
 */

/** Kartla ödemesi tamamlanmamış sipariş kaç saat sonra iptal edilir */
export const BEKLEYEN_SIPARIS_SAAT = 24

/**
 * Süresi dolmuş bekleyen siparişler. Havale siparişinin süresi daha uzun
 * (HAVALE_ODEME_SURESI_SAAT); kart siparişi 24 saatte düşer.
 */
function eskimisBekleyenler(): Prisma.OrderWhereInput {
  const simdi = Date.now()
  return {
    status: 'PENDING',
    paymentStatus: { not: 'paid' },
    OR: [
      { paymentMethod: 'havale', createdAt: { lt: new Date(simdi - HAVALE_ODEME_SURESI_SAAT * 3600_000) } },
      { NOT: { paymentMethod: 'havale' }, createdAt: { lt: new Date(simdi - BEKLEYEN_SIPARIS_SAAT * 3600_000) } },
    ],
  }
}

/**
 * Verilen kullanıcının eskimiş bekleyen siparişlerini iptal eder.
 * Yalnızca sunucudan çağrılır; `userId` çağıran tarafından oturumdan alınmalıdır.
 */
export async function cancelStalePendingOrders(userId: string): Promise<void> {
  try {
    const stale = await prisma.order.findMany({
      where: { userId, ...eskimisBekleyenler() },
      select: { id: true },
      take: 100,
    })
    if (stale.length === 0) return

    await prisma.order.updateMany({
      where: { id: { in: stale.map((o) => o.id) } },
      // paymentToken da siliniyor: token duran bir iptal, ödeme formu ayrı
      // sekmede açık kalmışsa sonradan tahsilata dönüşebiliyor ve callback
      // iptal edilmiş siparişi görüp iyzico'ya hiç sormuyordu.
      data: { status: 'CANCELLED', paymentStatus: 'failed', paymentToken: null },
    })

    // Rezerve edilen stoğu serbest bırak — aksi hâlde ödeme ekranını kapatan
    // her kullanıcı stoğu kalıcı olarak kilitlerdi.
    for (const o of stale) {
      await restoreStock(o.id, 'ödeme tamamlanmadı')
    }
  } catch (error) {
    // Temizlik işi; başarısız olursa sayfa yine de açılmalı
    console.error('[sipariş] bekleyen sipariş temizliği başarısız:', error)
  }
}

/**
 * TÜM kullanıcılar için aynı temizlik — zamanlanmış görev (cron) içindir.
 *
 * Kullanıcıya bağlı sürüm yalnızca müşteri kendi sipariş listesini açtığında
 * çalışıyor; ödeme ekranını kapatıp bir daha dönmeyen kullanıcıların
 * siparişleri yönetici listesinde sonsuza kadar birikiyordu.
 *
 * Kaç siparişin iptal edildiğini döndürür.
 */
export async function cancelAllStalePendingOrders(): Promise<number> {
  const stale = await prisma.order.findMany({
    where: eskimisBekleyenler(),
    select: { id: true, paymentMethod: true },
    take: 500,
  })

  if (stale.length === 0) return 0

  // ── Neden toplu güncelleme DEĞİL, sipariş sipariş ───────────────────────
  //
  // Burada önce 500 siparişin tamamı tek `updateMany` ile CANCELLED yapılıyor,
  // sonra döngüyle tek tek stok iade ediliyordu. Worker'ın süre sınırına
  // döngünün ortasında takılırsak sonuç şu oluyordu: siparişlerin HEPSİ iptal
  // edilmiş, ama bir kısmının stoğu geri verilmemiş. Ve bir daha verilemez —
  // çünkü bu görev yalnızca PENDING siparişleri arıyor, onlar artık CANCELLED.
  // Stok kalıcı olarak kilitli kalıyordu.
  //
  // Sipariş başına "önce stoğu iade et, sonra iptal et" sırası bunu çözüyor:
  // görev nerede kesilirse kesilsin, iptal edilmiş her siparişin stoğu geri
  // verilmiş oluyor. Yarıda kalanlar PENDING kaldığı için bir sonraki koşuda
  // yeniden ele alınıyorlar.
  //
  // Tek bir siparişin hatası görevin tamamını düşürmesin diye her adım ayrı
  // try/catch içinde.
  let iptalEdilen = 0

  for (const o of stale) {
    try {
      // ÖNCE stok — sıra önemli, yukarıdaki açıklamaya bakın.
      await restoreStock(o.id, 'ödeme tamamlanmadı')

      // Koşullu güncelleme: arada müşteri ödemeyi tamamladıysa (`paid`) ya da
      // siparişi kendisi iptal ettiyse burada 0 satır güncellenir ve siparişe
      // dokunulmaz.
      const sonuc = await prisma.order.updateMany({
        where: { id: o.id, status: 'PENDING', paymentStatus: { not: 'paid' } },
        data: { status: 'CANCELLED', paymentStatus: 'failed', paymentToken: null },
      })

      if (sonuc.count > 0) {
        iptalEdilen += 1
        await appendOrderNote(o.id, 'Ödeme tamamlanmadığı için otomatik iptal edildi.')
        // Havale müşterisi siparişi verip unutmuş olabilir; haber verilsin
        if (o.paymentMethod === 'havale') {
          await notifyOrderCancelled(o.id, `${HAVALE_ODEME_SURESI_SAAT} saat içinde ödeme ulaşmadığı için sipariş iptal edildi.`)
        }
      }
    } catch (error) {
      console.error('[sipariş] otomatik iptal başarısız:', o.id, error)
    }
  }

  return iptalEdilen
}
