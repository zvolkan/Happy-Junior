import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { formatOrderNo } from '@/lib/order-number'
import { BRAND, HAVALE_HESAPLARI, SITE_CONFIG } from '@/lib/constants'
import { HAVALE_ODEME_SURESI_SAAT } from '@/lib/checkout'
import KopyalaDugmesi from './KopyalaDugmesi'

export const metadata: Metadata = {
  title: 'Siparişiniz Alındı — Ödeme Bilgileri',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

const tl = (n: unknown) => Number(n).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })

/**
 * Havale/EFT siparişinden sonraki sayfa: IBAN, tutar, açıklama ve son ödeme
 * zamanı. Aynı bilgiler e-postayla da gidiyor; müşteri sayfayı kapatsa da
 * Hesabım → Siparişlerim'den buraya dönebilir.
 */
export default async function HavaleBilgiPage({ params }: { params: Promise<{ siparis: string }> }) {
  const { siparis } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(`/giris?redirect=${encodeURIComponent(`/odeme/havale/${siparis}`)}`)

  const order = await prisma.order.findFirst({
    where: { orderNumber: decodeURIComponent(siparis), userId: user.id, paymentMethod: 'havale' },
    select: {
      id: true,
      orderNumber: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      deliveryMethod: true,
      createdAt: true,
    },
  })
  if (!order) notFound()

  const no = formatOrderNo(order)
  const odendi = order.paymentStatus === 'paid'
  const iptal = order.status === 'CANCELLED'
  const sonOdeme = new Date(order.createdAt.getTime() + HAVALE_ODEME_SURESI_SAAT * 3600_000)
  const sonOdemeYazi = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  }).format(sonOdeme)
  const dekontMesaji = `Merhaba, ${no} numaralı siparişimin havale dekontunu gönderiyorum.`

  return (
    <div className="min-h-screen bg-paper px-4 py-12">
      {/* Sepet burada temizlenmiyor: ödeme sayfası sipariş oluşunca boşaltıyor.
          Müşteri bu sayfaya sonradan Siparişlerim'den dönebilir; o zaman
          yeni sepetini silmek yanlış olurdu. */}
      <div className="mx-auto max-w-lg space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Siparişiniz alındı</h1>
          <p className="mt-2 text-sm text-ink/65">
            {odendi
              ? 'Ödemeniz ulaştı, siparişiniz hazırlanıyor.'
              : iptal
                ? 'Bu sipariş iptal edilmiş.'
                : 'Ürünlerinizi ayırdık. Ödemeniz hesabımıza geçince siparişinizi onaylayıp hazırlamaya başlayacağız.'}
          </p>
        </div>

        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink/50">Sipariş numarası</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-mono text-base font-bold text-ink">
                {no} <KopyalaDugmesi metin={no} etiket="Sipariş numarasını kopyala" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink/50">Ödenecek tutar</dt>
              <dd className="mt-0.5 text-base font-extrabold text-brand-700">{tl(order.totalAmount)}</dd>
            </div>
          </dl>
        </section>

        {!odendi && !iptal && (
          <section className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-6">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-amber-900">Havale / EFT bilgileri</h2>

            {HAVALE_HESAPLARI.length > 0 ? (
              <ul className="mt-4 space-y-4">
                {HAVALE_HESAPLARI.map((h) => (
                  <li key={h.iban} className="rounded-2xl bg-white p-4">
                    <p className="text-sm font-bold text-ink">{h.banka}</p>
                    <p className="text-sm text-ink/70">{h.hesapSahibi}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[15px] font-semibold tracking-wide text-ink">
                      {h.iban} <KopyalaDugmesi metin={h.iban.replace(/\s/g, '')} etiket="IBAN'ı kopyala" />
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink/80">
                Hesap bilgilerimizi almak için WhatsApp&apos;tan bize yazın; sipariş numaranızı belirtmeniz yeterli.
              </p>
            )}

            <ul className="mt-4 space-y-1.5 text-sm text-ink/80">
              <li>
                Açıklamaya <strong className="font-mono">{no}</strong> yazın.
              </li>
              <li>
                Son ödeme: <strong>{sonOdemeYazi}</strong>. Bu süre içinde ödenmeyen sipariş iptal edilir.
              </li>
            </ul>

            <a
              href={`https://wa.me/${BRAND.whatsapp.phone}?text=${encodeURIComponent(dekontMesaji)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sticker btn-wa mt-5 w-full py-3"
            >
              Dekontu WhatsApp&apos;tan gönder
            </a>
          </section>
        )}

        {order.deliveryMethod === 'magaza' && !iptal && (
          <section className="rounded-3xl bg-white p-6 text-sm text-ink/75 shadow-sm ring-1 ring-ink/5">
            <h2 className="mb-1 font-bold text-ink">Mağazadan teslim</h2>
            Siparişiniz hazır olduğunda sizi arayacağız. {SITE_CONFIG.address} · {SITE_CONFIG.workingHours}
          </section>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/hesabim/siparislerim" className="btn-sticker btn-acik flex-1 py-3">
            Siparişlerim
          </Link>
          <Link href="/urunler" className="btn-sticker flex-1 py-3">
            Alışverişe devam
          </Link>
        </div>
        <p className="text-center text-xs text-ink/50">Bu bilgiler e-posta adresinize de gönderildi.</p>
      </div>
    </div>
  )
}
