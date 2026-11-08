-- ═══════════════════════════════════════════════════════════════════════════
-- Happy Junior — ek güncelleme 02: ürün kodu olmayan ürünlere kod ver
--
-- Ürün kodları artık sistemde üretiliyor (HJ-00001, HJ-00002 …). Önceden
-- eklenen ürünlerin kodu boş; bu dosya onlara sıradaki kodları verir.
-- Tekrar çalıştırmak zararsızdır (yalnızca kodu boş olanlara dokunur).
-- ═══════════════════════════════════════════════════════════════════════════

WITH son AS (
  SELECT COALESCE(MAX(SUBSTRING(sku FROM 4)::INT), 0) AS n
  FROM products
  WHERE sku ~ '^HJ-[0-9]+$'
),
sirali AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS sira
  FROM products
  WHERE sku IS NULL OR sku = ''
)
UPDATE products p
SET sku = 'HJ-' || LPAD(((SELECT n FROM son) + s.sira)::TEXT, 5, '0')
FROM sirali s
WHERE p.id = s.id;
