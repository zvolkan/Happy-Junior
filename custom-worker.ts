// `.open-next/worker.js` derleme çıktısıdır; kaynak ağacında yoktur, bu yüzden
// TypeScript onu bulamaz. Derleme sırasında üretiliyor.
// @ts-ignore — derleme çıktısı olduğu için temiz bir çalışma kopyasında yok,
// derlemeden sonra var. `@ts-expect-error` kullanılamaz: dosya varken
// "kullanılmayan yönerge" hatası verir.
import { default as handler } from './.open-next/worker.js'

/**
 * Worker giriş noktası.
 *
 * OpenNext'in ürettiği worker yalnızca `fetch` handler'ı dışa veriyor. Buraya
 * iki şey daha ekliyoruz: zamanlanmış görev (cron) ve hız sayacı Durable
 * Object'i.
 *
 * ── Cron neden HTTP isteğiyle çalışıyor? ────────────────────────────────────
 *
 * Temizlik işi `cancelAllStalePendingOrders()` fonksiyonunda ve o fonksiyon
 * Prisma üzerinden veritabanına gidiyor. Prisma istemcisi ise istek bağlamına
 * bağlı (bkz. src/lib/db.ts): `getCloudflareContext()` ve React `cache()`
 * yalnızca bir istek içinde doğru çalışıyor. `scheduled` handler'da böyle bir
 * bağlam yok.
 *
 * Fonksiyonu doğrudan çağırmak yerine kendi HTTP uç noktamıza istek atıyoruz.
 * Böylece iş, halihazırda çalıştığı bilinen normal istek yolundan geçiyor ve
 * `src/lib/stale-orders.ts` ile `src/app/api/cron/...` dosyalarına hiç
 * dokunmamış oluyoruz. `CRON_SECRET` kontrolü de anlamını koruyor.
 *
 * ── Tek cron, birden çok görev ─────────────────────────────────────────────
 *
 * Cloudflare'in ücretsiz planında HESAP başına en fazla 5 cron tanımlanabiliyor
 * ve aynı hesapta başka worker'lar da var. Bu yüzden wrangler.jsonc'ta tek bir
 * saatlik zamanlama ("30 * * * *") var; hangi görevin o saatte çalışacağına
 * aşağıdaki tablo karar veriyor (`saat`: UTC; boşsa her saat).
 */

// Durable Object sınıfı buradan dışa verilmeli ki wrangler bağlamayı bulabilsin
export { HizSayaci } from './src/lib/hiz-sayaci'

type Gorev = { yol: string; ad: string; saatler?: number[] }

/** Saatlik tetiklemede çalışacak görevler. `saatler` UTC; yoksa her saat. */
const GOREVLER: Gorev[] = [
  // Her saat — süresi dolan bekleyen siparişleri iptal et. Havale için tanınan
  // süre (48 saat) saatlik kontrolle en fazla bir saat aşılır; günde bir
  // kontrolde neredeyse bir gün aşılabiliyordu.
  { yol: '/api/cron/bekleyen-siparisler', ad: 'bekleyen sipariş temizliği' },
  // Her sabah 06:30 UTC (TR 09:30) — Supabase kota kontrolü
  { yol: '/api/cron/kota', ad: 'Supabase kota kontrolü', saatler: [6] },
  // Her saat — sonucu öğrenilemeyen kart iadelerinin takibi. Kart ödemesi
  // kapalıyken bakacak bir şey bulamayıp hemen döner.
  { yol: '/api/cron/iade-mutabakati', ad: 'iade mutabakatı' },
]

export default {
  fetch: handler.fetch,

  async scheduled(controller: ScheduledController, env: CloudflareEnv, ctx: ExecutionContext) {
    const saat = new Date(controller.scheduledTime).getUTCHours()
    const calisacak = GOREVLER.filter((g) => !g.saatler || g.saatler.includes(saat))

    const is = (async () => {
      const e = env as unknown as { CRON_SECRET?: string; NEXT_PUBLIC_SITE_URL?: string }
      const secret = e.CRON_SECRET
      if (!secret) {
        console.error('[cron] CRON_SECRET tanımlı değil; zamanlanmış görevler çalıştırılmadı.')
        return
      }

      const self = env.WORKER_SELF_REFERENCE
      if (!self) {
        console.error('[cron] WORKER_SELF_REFERENCE bağlaması yok.')
        return
      }

      const taban = e.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') || 'https://happyjunioranamur.com'

      // Sırayla: aynı anda veritabanına yüklenmesinler, biri patlarsa diğerleri yine çalışsın
      for (const gorev of calisacak) {
        try {
          const res = await self.fetch(
            new Request(new URL(gorev.yol, taban), { headers: { authorization: `Bearer ${secret}` } }),
          )
          const govde = await res.text()
          console.log(`[cron] ${gorev.ad} → ${res.status} ${govde.slice(0, 200)}`)
        } catch (error) {
          console.error(`[cron] ${gorev.ad} isteği başarısız:`, error)
        }
      }
    })()

    // waitUntil olmadan handler dönünce iş yarıda kesilebilir
    ctx.waitUntil(is)
  },
} satisfies ExportedHandler<CloudflareEnv>
