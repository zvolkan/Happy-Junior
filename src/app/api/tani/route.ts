import { NextResponse } from 'next/server'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { Client } from 'pg'
import { getDbAsync } from '@/lib/db'

/**
 * GEÇİCİ TANI UCU — veritabanı bağlantısı çözülünce SİLİNECEK.
 *
 * Cloudflare kayıtları Prisma hatalarının yalnızca yığın izini gösteriyor,
 * mesajı değil. Bu uç bağlantıyı adım adım dener ve her adımın gerçek hata
 * metnini döndürür. Veri döndürmez; yalnızca sayılar ve hata metinleri.
 */
export const dynamic = 'force-dynamic'

type Adim = { adim: string; ok: boolean; sonuc?: unknown; hata?: unknown }

function hataOzeti(e: unknown): unknown {
  if (!(e instanceof Error)) return String(e)
  const x = e as Error & { code?: string; cause?: unknown; errno?: unknown; syscall?: string }
  return {
    ad: x.name,
    mesaj: x.message,
    kod: x.code,
    syscall: x.syscall,
    neden: x.cause ? hataOzeti(x.cause) : undefined,
  }
}

export async function GET() {
  const adimlar: Adim[] = []

  // 1. Hyperdrive bağlaması
  let dizi: string | null = null
  try {
    const { env } = await getCloudflareContext({ async: true })
    const hd = (env as { HYPERDRIVE?: { connectionString: string; host: string; port: number; user: string; database: string } })
      .HYPERDRIVE
    dizi = hd?.connectionString ?? null
    adimlar.push({
      adim: 'hyperdrive bağlaması',
      ok: !!hd,
      sonuc: hd ? { host: hd.host, port: hd.port, kullanici: hd.user, veritabani: hd.database } : 'YOK',
    })
  } catch (e) {
    adimlar.push({ adim: 'hyperdrive bağlaması', ok: false, hata: hataOzeti(e) })
  }

  // 2. Doğrudan pg ile bağlan ve basit sorgular
  if (dizi) {
    const c = new Client({ connectionString: dizi })
    try {
      await c.connect()
      adimlar.push({ adim: 'pg connect', ok: true })
      const r = await c.query(
        `select current_database() as db, current_user as kullanici,
                (select count(*) from information_schema.tables where table_schema='public')::int as tablo_sayisi,
                to_regclass('public.products') is not null as products_var`,
      )
      adimlar.push({ adim: 'pg sorgu', ok: true, sonuc: r.rows[0] })
    } catch (e) {
      adimlar.push({ adim: 'pg', ok: false, hata: hataOzeti(e) })
    } finally {
      await c.end().catch(() => {})
    }
  }

  // 3. Prisma ile gerçek sorgu
  try {
    const db = await getDbAsync()
    const n = await db.product.count()
    adimlar.push({ adim: 'prisma product.count', ok: true, sonuc: n })
  } catch (e) {
    adimlar.push({ adim: 'prisma product.count', ok: false, hata: hataOzeti(e) })
  }

  return NextResponse.json({ adimlar }, { headers: { 'cache-control': 'no-store' } })
}
