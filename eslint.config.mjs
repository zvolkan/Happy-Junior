// ESLint düz yapılandırma. Next.js 16'da `next lint` kaldırıldı; lint artık
// doğrudan `npm run lint` (eslint .) ile çalışıyor.
import nextVitals from 'eslint-config-next/core-web-vitals'

const config = [
  ...nextVitals,
  {
    ignores: ['.next/**', '.open-next/**', '.wrangler/**', 'node_modules/**', 'cloudflare-env.d.ts', 'next-env.d.ts'],
  },
]

export default config
