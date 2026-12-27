import { useMemo, useState } from 'preact/hooks';
import {
  FALLBACK_IMAGE,
  formatBRL,
  getPublicApiUrl,
  pixPrice,
  type ProductDetail,
  type ShippingQuote,
} from '../../lib/api';
import { addToCart } from '../../stores/cartStore';
import { openChatWithPrompt } from '../../stores/chatStore';

interface Props {
  product: ProductDetail;
}

export default function VariantSelector({ product }: Props) {
  const colors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string; images: string[] }>();
    for (const v of product.variants) {
      if (!map.has(v.color_name)) {
        map.set(v.color_name, {
          name: v.color_name,
          hex: v.color_hex,
          images: v.images_json?.length ? v.images_json : [FALLBACK_IMAGE],
        });
      }
    }
    return Array.from(map.values());
  }, [product]);

  const [selectedColor, setSelectedColor] = useState<string>(colors[0]?.name || '');
  const variantsOfColor = useMemo(
    () => product.variants.filter((v) => v.color_name === selectedColor),
    [product, selectedColor]
  );

  const firstAvailable = variantsOfColor.find((v) => v.stock_quantity > 0) || variantsOfColor[0];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(firstAvailable?.id || '');
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  const [cep, setCep] = useState<string>('');
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(null);
  const [shippingError, setShippingError] = useState<string>('');
  const [shippingLoading, setShippingLoading] = useState<boolean>(false);

  const activeVariant =
    variantsOfColor.find((v) => v.id === selectedVariantId) ||
    variantsOfColor.find((v) => v.stock_quantity > 0) ||
    variantsOfColor[0];

  const gallery =
    activeVariant?.images_json?.length
      ? activeVariant.images_json
      : colors.find((c) => c.name === selectedColor)?.images || [FALLBACK_IMAGE];

  function handleSelectColor(colorName: string) {
    setSelectedColor(colorName);
    setActiveImageIdx(0);
    const matching = product.variants.filter((v) => v.color_name === colorName);
    const nextAvail = matching.find((v) => v.stock_quantity > 0) || matching[0];
    if (nextAvail) setSelectedVariantId(nextAvail.id);
  }

  function handleAddToCart() {
    if (!activeVariant || activeVariant.stock_quantity <= 0) return;
    addToCart(
      {
        variant_id: activeVariant.id,
        product_slug: product.slug,
        sku_code: activeVariant.sku_code,
        name: product.name,
        color_name: activeVariant.color_name,
        color_hex: activeVariant.color_hex,
        size: activeVariant.size,
        price: Number(activeVariant.price),
        max_stock: activeVariant.stock_quantity,
        weight_grams: activeVariant.weight_grams,
        image_url: gallery[0] || FALLBACK_IMAGE,
      },
      1,
      true
    );
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  }

  async function handleQuoteShipping(e: Event) {
    e.preventDefault();
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) {
      setShippingError('Informe um CEP válido com 8 dígitos.');
      return;
    }
    setShippingLoading(true);
    setShippingError('');
    try {
      const res = await fetch(`${getPublicApiUrl()}/api/checkout/shipping-quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cep: digits,
          total_weight_grams: activeVariant?.weight_grams || 700,
          subtotal: Number(activeVariant?.price || 0),
        }),
      });
      if (!res.ok) throw new Error('Não foi possível calcular o frete.');
      const data: ShippingQuote = await res.json();
      setShippingQuote(data);
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Erro ao simular frete.');
    } finally {
      setShippingLoading(false);
    }
  }

  const priceNum = Number(activeVariant?.price || 0);
  const pixVal = pixPrice(priceNum, 5);
  const installmentVal = Math.round((priceNum / 6) * 100) / 100;
  const sizeGuideSizes = product.size_guide_json?.sizes || {};
  const sizeGuideEntries = Object.entries(sizeGuideSizes);
  const guideColumns = sizeGuideEntries.length > 0 ? Object.keys(sizeGuideEntries[0][1]) : [];

  const columnLabels: Record<string, string> = {
    chest: 'Tórax (cm)',
    length: 'Comprimento (cm)',
    shoulder: 'Ombro (cm)',
    sleeve: 'Manga (cm)',
    recommended_height_cm: 'Altura (cm)',
    recommended_weight_kg: 'Peso (kg)',
    insole_cm: 'Palmilha (cm)',
    eu: 'EU',
    us: 'US',
    diameter_mm: 'Diâmetro (mm)',
    circumference_mm: 'Circunf. (mm)',
    width: 'Largura',
    height: 'Altura',
    depth: 'Profund.',
    capacity_liters: 'Capacidade',
    lens_width_mm: 'Lente (mm)',
    bridge_mm: 'Ponte (mm)',
    temple_mm: 'Haste (mm)',
  };

  return (
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
      {/* Left: Product Gallery */}
      <div class="lg:col-span-7 space-y-3">
        <div class="relative aspect-[4/4.2] w-full overflow-hidden border border-velnora-forest/15 bg-velnora-sand">
          <img
            src={gallery[activeImageIdx] || gallery[0] || FALLBACK_IMAGE}
            alt={`${product.name} — ${selectedColor}`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
            }}
            class="h-full w-full object-cover transition-all duration-500"
          />

          <div class="absolute left-3 top-3 sm:left-5 sm:top-5 flex flex-wrap gap-2">
            <span class="bg-velnora-forest/90 px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-velnora-cream backdrop-blur-sm">
              {activeVariant?.sku_code}
            </span>
            {activeVariant && activeVariant.stock_quantity > 0 && activeVariant.stock_quantity <= 4 && (
              <span class="inline-flex items-center gap-1.5 bg-velnora-terracotta px-3 py-1.5 text-[0.6875rem] font-normal uppercase tracking-[0.12em] text-velnora-cream">
                Últimas {activeVariant.stock_quantity} un.
              </span>
            )}
          </div>
        </div>

        {gallery.length > 1 && (
          <div class="flex gap-2.5">
            {gallery.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                class={`h-16 w-16 sm:h-24 sm:w-24 overflow-hidden border-2 transition-opacity cursor-pointer ${
                  activeImageIdx === idx
                    ? 'border-velnora-terracotta opacity-100'
                    : 'border-velnora-forest/15 opacity-60 hover:opacity-100'
                }`}
              >
                <img src={imgUrl} alt="" class="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Buy Panel & Specs */}
      <div class="lg:col-span-5 space-y-6">
        <div class="auralis-panel p-6 sm:p-8 space-y-6">
          <div>
            <div class="flex items-center justify-between gap-3">
              <span class="auralis-counter text-[0.75rem] text-velnora-terracotta">
                VELNORA · COLEÇÃO ATUAL
              </span>
              <span class="inline-flex items-center gap-2 border border-velnora-forest/15 bg-white px-3 py-1 text-[0.6875rem] font-light uppercase tracking-[0.12em] text-velnora-forest">
                <span class="auralis-dot" aria-hidden="true" />
                Estoque Live
              </span>
            </div>
            <h1 class="auralis-h2 mt-2.5 text-[1.75rem] sm:text-[2.5rem] text-velnora-forest">
              {product.name}
            </h1>
            <p class="auralis-body mt-3 text-[0.875rem] text-velnora-forest/75">
              {product.description}
            </p>
          </div>

          {/* Price Block */}
          <div class="border-y border-velnora-forest/15 py-5">
            <div class="flex flex-wrap items-baseline gap-3">
              <span class="text-[2rem] sm:text-[2.75rem] font-extralight leading-none tabular-nums text-velnora-forest">
                {formatBRL(priceNum)}
              </span>
              <span class="border border-velnora-terracotta/40 bg-velnora-terracotta/10 px-2.5 py-1 text-[0.75rem] font-medium text-velnora-terracotta">
                5% OFF no Pix: {formatBRL(pixVal)}
              </span>
            </div>
            <p class="mt-2 text-[0.8125rem] font-light text-velnora-forest/75">
              ou até <strong class="font-medium text-velnora-forest">6x de {formatBRL(installmentVal)}</strong> sem juros
            </p>
          </div>

          {/* Color Selector */}
          <div>
            <div class="mb-2.5 flex items-center justify-between">
              <span class="auralis-counter text-[0.6875rem] text-velnora-forest/65">COR SELECIONADA</span>
              <span class="text-[0.8125rem] font-normal uppercase tracking-[0.06em] text-velnora-forest">
                {selectedColor}
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              {colors.map((c) => {
                const isSelected = c.name === selectedColor;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleSelectColor(c.name)}
                    class={`flex items-center gap-2 border px-3.5 py-2 text-[0.75rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-velnora-forest bg-velnora-forest text-velnora-cream font-normal'
                        : 'border-velnora-forest/20 bg-white text-velnora-forest font-light hover:border-velnora-forest'
                    }`}
                  >
                    <span
                      class="h-3 w-3 border border-black/30"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div>
            <div class="mb-2.5 flex items-center justify-between">
              <span class="auralis-counter text-[0.6875rem] text-velnora-forest/65">TAMANHO (SKU REAL)</span>
              {activeVariant && (
                <span class="text-[0.75rem] font-light uppercase tracking-[0.08em] text-velnora-forest/70">
                  {activeVariant.stock_quantity > 0
                    ? `${activeVariant.stock_quantity} disponíveis`
                    : 'Esgotado'}
                </span>
              )}
            </div>
            <div class="grid grid-cols-4 gap-2">
              {variantsOfColor.map((v) => {
                const isOut = v.stock_quantity <= 0;
                const isSelected = activeVariant?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => setSelectedVariantId(v.id)}
                    title={isOut ? `Tamanho ${v.size} esgotado` : `${v.stock_quantity} unidades disponíveis`}
                    class={`flex flex-col items-center justify-center border py-2.5 text-[0.8125rem] tabular-nums transition-colors ${
                      isOut
                        ? 'border-velnora-forest/10 bg-velnora-sand/60 text-velnora-forest/30 line-through cursor-not-allowed'
                        : isSelected
                        ? 'border-velnora-forest bg-velnora-forest text-velnora-cream font-normal cursor-pointer'
                        : 'border-velnora-forest/20 bg-white text-velnora-forest font-light hover:border-velnora-terracotta cursor-pointer'
                    }`}
                  >
                    <span>{v.size}</span>
                    {isOut && (
                      <span class="mt-0.5 text-[0.5625rem] uppercase tracking-[0.1em] no-underline text-velnora-forest/45">
                        Esgotado
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTAs */}
          <div class="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!activeVariant || activeVariant.stock_quantity <= 0}
              class="auralis-btn-solid w-full justify-between"
            >
              <span>
                {!activeVariant || activeVariant.stock_quantity <= 0
                  ? 'SKU Indisponível'
                  : addedFeedback
                  ? '✓ Adicionado à Sacola'
                  : 'Adicionar à Sacola'}
              </span>
              <span aria-hidden="true">↗</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openChatWithPrompt(
                  `Qual o tamanho ideal para mim na peça "${product.name}" (slug ${product.slug})? Pode consultar a tabela de medidas?`
                )
              }
              class="auralis-btn-glass w-full justify-between text-left"
            >
              <span>Dúvida no caimento? Consultar IA de Medidas</span>
              <span class="auralis-dot" aria-hidden="true" />
            </button>
          </div>

          {/* Inline CEP Shipping Simulator */}
          <div class="border-t border-velnora-forest/15 pt-5">
            <p class="mb-2.5 auralis-counter text-[0.6875rem] text-velnora-forest/65">
              SIMULAR FRETE &amp; PRAZO
            </p>
            <form onSubmit={handleQuoteShipping} class="auralis-form-bar flex items-stretch">
              <input
                type="text"
                value={cep}
                onInput={(e) => setCep((e.currentTarget as HTMLInputElement).value)}
                placeholder="Seu CEP (ex: 01310-100)"
                maxLength={9}
                class="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-[0.875rem] font-normal text-velnora-forest placeholder:text-velnora-forest/45 outline-none"
              />
              <button
                type="submit"
                disabled={shippingLoading}
                class="bg-velnora-forest px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.08em] text-velnora-cream transition-colors hover:bg-velnora-terracotta cursor-pointer"
              >
                {shippingLoading ? '...' : 'Calcular'}
              </button>
            </form>
            {shippingError && <p class="mt-2 text-xs text-red-700">{shippingError}</p>}
            {shippingQuote && (
              <div class="mt-3 space-y-2 border border-velnora-forest/15 bg-velnora-sand/70 p-3.5 text-xs">
                <p class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
                  {shippingQuote.cep} · {shippingQuote.region}
                </p>
                {shippingQuote.options.map((opt) => (
                  <div key={opt.code} class="flex items-center justify-between text-velnora-forest">
                    <span class="font-light">
                      <strong class="font-medium">{opt.code}</strong> ({opt.estimated_days_min}–{opt.estimated_days_max} dias úteis)
                    </span>
                    <span class={opt.is_free ? 'font-medium text-velnora-terracotta' : 'tabular-nums'}>
                      {opt.is_free ? 'GRÁTIS' : formatBRL(opt.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Specifications & Size Guide Table */}
        <div class="auralis-panel p-6 space-y-4">
          <div class="flex items-center justify-between border-b border-velnora-forest/15 pb-3">
            <span class="auralis-caps text-[0.8125rem] text-velnora-forest">Especificações &amp; Medidas</span>
            <span class="auralis-counter text-[0.6875rem] text-velnora-terracotta">
              {product.size_guide_json?.unit || 'cm'}
            </span>
          </div>
          <p class="text-[0.8125rem] font-light text-velnora-forest/75">
            <strong class="font-medium text-velnora-forest">Composição:</strong> {product.material}
          </p>
          {product.size_guide_json?.fit && (
            <p class="text-[0.8125rem] font-light text-velnora-forest/70">{product.size_guide_json.fit}</p>
          )}

          {sizeGuideEntries.length > 0 && (
            <div class="overflow-x-auto pt-1">
              <table class="w-full text-left font-mono text-[0.6875rem]">
                <thead>
                  <tr class="border-b border-velnora-forest/15 text-velnora-forest/65">
                    <th class="py-2 pr-3 font-medium uppercase">Tam</th>
                    {guideColumns.map((col) => (
                      <th key={col} class="py-2 pr-3 font-medium uppercase">
                        {columnLabels[col] || col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody class="divide-y divide-velnora-forest/10 text-velnora-forest">
                  {sizeGuideEntries.map(([sz, cols]) => (
                    <tr key={sz}>
                      <td class="py-2 pr-3 font-semibold text-velnora-forest">{sz}</td>
                      {guideColumns.map((col) => (
                        <td key={col} class="py-2 pr-3 font-light text-velnora-forest/80">
                          {cols[col]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
