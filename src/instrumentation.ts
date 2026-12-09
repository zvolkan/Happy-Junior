/**
 * Sunucu hatalarını okunur biçimde loglar.
 *
 * Cloudflare kayıtlarında Prisma/sunucu bileşeni hataları yalnızca yığın izi
 * olarak görünüyor; mesaj, hata kodu ve Prisma'nın `meta` bilgisi kayboluyor.
 * Next.js her yakalanmamış sunucu hatasında `onRequestError`'ı çağırıyor;
 * burada bu alanları tek satırlık JSON olarak yazıyoruz.
 *
 * Kişisel veri yazılmaz: yalnızca yol, rota ve hatanın kendi alanları.
 */

type HataBilgisi = {
  ad?: string
  mesaj?: string
  kod?: unknown
  meta?: unknown
  neden?: HataBilgisi | string
}

function ozet(e: unknown, derinlik = 0): HataBilgisi | string {
  if (!(e instanceof Error)) return String(e).slice(0, 500)
  const x = e as Error & { code?: unknown; meta?: unknown; cause?: unknown }
  return {
    ad: x.name,
    mesaj: x.message?.slice(0, 1000),
    kod: x.code,
    meta: x.meta,
    neden: x.cause && derinlik < 3 ? ozet(x.cause, derinlik + 1) : undefined,
  }
}

export async function register() {}

export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routePath: string; routeType: string },
) {
  console.error(
    '[sunucu-hatası]',
    JSON.stringify({
      yol: request.path.split('?')[0],
      yontem: request.method,
      rota: context.routePath,
      tur: context.routeType,
      hata: ozet(err),
    }),
  )
}
