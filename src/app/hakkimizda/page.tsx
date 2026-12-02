import type { Metadata } from 'next'
import Link from 'next/link'
import Breadcrumb from '@/components/ui/Breadcrumb'
import Icon, { type IconName } from '@/components/ui/Icon'
import Reveal from '@/components/ui/Reveal'
import RevealGroup from '@/components/ui/RevealGroup'
import { BRAND, SITE_CONFIG } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'Hakkımızda',
  description: `2021'de Anamur'da kurulan ${BRAND.name}: yenidoğandan 14 yaşa bebek ve çocuk giyimi, araç-gereç ve oyuncak.`,
  alternates: { canonical: '/hakkimizda' },
}

const DEGERLER: { icon: IconName; baslik: string; aciklama: string }[] = [
  {
    icon: 'favori',
    baslik: 'Özenle seçilmiş ürünler',
    aciklama: 'Yenidoğandan 14 yaşa giyim, ayakkabı, araç-gereç ve oyuncakları sezonun yeni koleksiyonlarından seçiyoruz.',
  },
  {
    icon: 'kullanici',
    baslik: 'Beden konusunda yanınızdayız',
    aciklama: 'Emin olamadığınız bedeni WhatsApp’tan sorun; çocuğunuzun yaşına ve boyuna göre birlikte seçelim.',
  },
  {
    icon: 'kargo',
    baslik: 'Anamur’dan her yere',
    aciklama: 'Siparişlerinizi kargoyla gönderiyoruz; Anamur’daysanız mağazamızdan da teslim alabilirsiniz.',
  },
]

/** Mağazanın kendi verdiği öne çıkan bilgiler */
const RAKAMLAR = [
  { deger: '2021', etiket: 'Kuruluş yılımız' },
  { deger: '0–14 Yaş', etiket: 'Geniş ürün yelpazemiz' },
  { deger: 'Anamur', etiket: 'Çıkış noktamız' },
  { deger: 'Mutluluk ve Güven', etiket: 'Alışveriş anlayışımız' },
]

export default function HakkimizdaPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <section className="brand-surface py-20">
        <div className="container-main">
          <Breadcrumb
            koyu
            className="mb-8"
            adimlar={[{ label: 'Ana Sayfa', href: '/' }, { label: 'Hakkımızda' }]}
          />
          <div className="max-w-2xl">
            <p className="font-bold uppercase text-sm tracking-widest mb-3 text-brand-200">Biz Kimiz</p>
            <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-6">
              {BRAND.name} Hakkında
            </h1>
            <p className="text-white/75 text-lg leading-relaxed">{BRAND.description}</p>
          </div>
        </div>
      </section>

      {/* Metin mağazanın kendisinden (Aralık 2026) */}
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="max-w-3xl mx-auto">
            <Reveal>
              <h2 className="text-3xl font-black text-gray-900 leading-tight mb-6 rule-under">
                Miniklerin büyük mutluluğu
              </h2>
              <div className="space-y-5 text-gray-700 leading-relaxed text-lg">
                <p>
                  2021 yılında Mersin Anamur’da kurulan {BRAND.name}, bebek ve çocuk giyim
                  alanında kaliteyi, şıklığı ve konforu bir araya getirme hedefiyle yola çıktı.
                </p>
                <p>
                  Yenidoğan döneminden 14 yaşa kadar geniş ürün yelpazemizle miniklerin her yaşına,
                  her tarzına ve her ihtiyacına hitap ediyoruz. Çocukların rahatlığını ön planda
                  tutarken, onların renkli dünyasına eşlik eden şık ve özenle seçilmiş koleksiyonlar
                  sunuyoruz.
                </p>
                <p>
                  Kurulduğumuz günden bu yana müşteri memnuniyetini temel değerimiz olarak
                  benimsiyor, güvenilir alışveriş anlayışımız ve kaliteli ürün seçeneklerimizle
                  ailelerin tercihi olmaktan mutluluk duyuyoruz.
                </p>
                <p>
                  <strong className="text-gray-900">{BRAND.name} olarak bizim için her çocuk özeldir.</strong>{' '}
                  Miniklerin mutluluğuna ortak olmak ve ailelere keyifli bir alışveriş deneyimi
                  sunmak için çalışmaya devam ediyoruz.
                </p>
              </div>
            </Reveal>

            <dl className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {RAKAMLAR.map((r) => (
                <div key={r.etiket} className="rounded-2xl bg-brand-50 p-4 text-center">
                  <dt className="sr-only">{r.etiket}</dt>
                  <dd>
                    <span className="block font-display text-xl font-extrabold leading-tight text-brand-700">{r.deger}</span>
                    <span className="mt-1 block text-xs text-gray-600">{r.etiket}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="container-main">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <RevealGroup itemClassName="h-full">
              {DEGERLER.map((d) => (
                <div key={d.baslik} className="h-full bg-white rounded-2xl border border-gray-100 p-6">
                  <Icon name={d.icon} className="w-8 h-8 text-brand-600 mb-4" />
                  <h3 className="font-bold text-gray-900 mb-2">{d.baslik}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{d.aciklama}</p>
                </div>
              ))}
            </RevealGroup>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="container-main text-center">
          <h2 className="text-2xl font-black text-gray-900 mb-3">Mağazamıza bekleriz</h2>
          <p className="text-gray-600 mb-1">
            {SITE_CONFIG.mapsUrl ? (
              <a href={SITE_CONFIG.mapsUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-gray-900">
                {SITE_CONFIG.address}
              </a>
            ) : (
              SITE_CONFIG.address
            )}
          </p>
          <p className="text-gray-600 mb-8">{SITE_CONFIG.workingHours}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/urunler"
              className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold transition-colors"
            >
              Ürünleri İncele
            </Link>
            <Link
              href="/iletisim"
              className="px-6 py-3 rounded-xl border border-gray-200 hover:border-gray-300 text-gray-800 font-semibold transition-colors"
            >
              İletişim
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
