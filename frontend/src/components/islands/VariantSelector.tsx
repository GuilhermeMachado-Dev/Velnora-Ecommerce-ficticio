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

  // Inline CEP shipping quote state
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
    <div class="grid grid-cols-1 gap-6 sm:gap-10 lg:grid-cols-12 lg:items-start">
      {/* Left: Hanzo Dark Media Frame Gallery */}
      <div class="lg:col-span-7 space-y-3 sm:space-y-4">
        <div class="hanzo-surface relative aspect-[4/4.2] w-full overflow-hidden rounded-[20px] sm:rounded-[28px] bg-[#0b0b0f]">
          <img
            src={gallery[activeImageIdx] || gallery[0] || FALLBACK_IMAGE}
            alt={`${product.name} — ${selectedColor}`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
            }}
            class="h-full w-full object-cover transition-all duration-500"
          />

          {/* Top badges */}
          <div class="absolute left-3 top-3 sm:left-5 sm:top-5 flex flex-wrap gap-1.5 sm:gap-2">
            <span class="rounded-full bg-black/75 border border-white/15 px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[9.5px] sm:text-[11px] uppercase tracking-widest text-white backdrop-blur-md">
              {activeVariant?.sku_code}
            </span>
            {activeVariant && activeVariant.stock_quantity > 0 && activeVariant.stock_quantity <= 4 && (
              <span class="rounded-full bg-[#ee0b1f] px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[9.5px] sm:text-[11px] uppercase tracking-wider text-white shadow-[0_6px_20px_rgba(238,11,31,0.5)]">
                Últimas {activeVariant.stock_quantity} un.
              </span>
            )}
          </div>
        </div>

        {/* Thumbnails */}
        {gallery.length > 1 && (
          <div class="flex gap-2 sm:gap-3">
            {gallery.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                class={`h-16 w-16 sm:h-24 sm:w-24 overflow-hidden rounded-xl sm:rounded-2xl border-2 transition cursor-pointer ${
                  activeImageIdx === idx
                    ? 'border-[#ee0b1f] shadow-[0_0_16px_rgba(238,11,31,0.3)]'
                    : 'border-white/10 opacity-60 hover:opacity-100'
                }`}
              >
                <img src={imgUrl} alt="" class="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Buy Box & Specs */}
      <div class="lg:col-span-5 space-y-5 sm:space-y-6">
        <div class="hanzo-surface rounded-[22px] sm:rounded-[28px] p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div>
            <div class="flex items-center justify-between gap-3">
              <span class="hanzo-eyebrow text-lg sm:text-xl text-[#ff2438]">{product.brand} Drop 04</span>
              <span class="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-white/70">
                <span class="hanzo-status-dot" />
                Estoque Live
              </span>
            </div>
            <h1 class="hanzo-h2 mt-1.5 sm:mt-2 text-2xl sm:text-4xl text-white">{product.name}</h1>
            <p class="mt-2.5 sm:mt-3 text-xs sm:text-sm leading-relaxed text-white/65">{product.description}</p>
          </div>

          {/* Hanzo Light-300 Price Numeral */}
          <div class="border-y border-white/10 py-4 sm:py-5">
            <div class="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
              <span class="hanzo-numeral text-3xl sm:text-5xl text-white">{formatBRL(priceNum)}</span>
              <span class="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 sm:py-1 font-mono text-[10px] sm:text-[11px] text-emerald-400">
                5% OFF no Pix: {formatBRL(pixVal)}
              </span>
            </div>
            <p class="mt-1.5 sm:mt-2 font-mono text-[11px] sm:text-xs text-white/50">
              ou até <strong class="text-white/85">6x de {formatBRL(installmentVal)}</strong> sem juros
            </p>
          </div>

          {/* Color Selector */}
          <div>
            <div class="mb-2 flex items-center justify-between">
              <span class="font-mono text-[10.5px] sm:text-[11px] uppercase tracking-widest text-white/45">
                Cor selecionada
              </span>
              <span class="text-xs sm:text-sm font-medium text-white">{selectedColor}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              {colors.map((c) => {
                const isSelected = c.name === selectedColor;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleSelectColor(c.name)}
                    class={`flex items-center gap-2 rounded-full border px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium transition cursor-pointer ${
                      isSelected
                        ? 'border-[#ee0b1f] bg-[#ee0b1f]/15 text-white'
                        : 'border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30'
                    }`}
                  >
                    <span
                      class="h-3 w-3 sm:h-4 sm:w-4 rounded-full border border-white/40"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector with Visual Lock for Out-of-Stock SKUs */}
          <div>
            <div class="mb-2 flex items-center justify-between">
              <span class="font-mono text-[10.5px] sm:text-[11px] uppercase tracking-widest text-white/45">
                Tamanho (SKU Real)
              </span>
              {activeVariant && (
                <span class="font-mono text-[10.5px] sm:text-[11px] text-white/60">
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
                    class={`relative flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border py-2.5 sm:py-3 font-mono text-xs sm:text-sm transition ${
                      isOut
                        ? 'border-white/5 bg-white/[0.02] text-white/25 line-through cursor-not-allowed'
                        : isSelected
                        ? 'border-[#ee0b1f] bg-[#ee0b1f] text-white font-semibold shadow-[0_6px_18px_rgba(238,11,31,0.35)] cursor-pointer'
                        : 'border-white/12 bg-white/[0.04] text-white/85 hover:border-[#ee0b1f]/60 cursor-pointer'
                    }`}
                  >
                    <span>{v.size}</span>
                    {isOut && (
                      <span class="mt-0.5 text-[8px] sm:text-[9px] uppercase tracking-wider no-underline text-[#ff2438]/70">
                        Esgotado
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTAs */}
          <div class="space-y-2.5 sm:space-y-3 pt-1">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!activeVariant || activeVariant.stock_quantity <= 0}
              class="hanzo-btn-primary w-full justify-between disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>
                {!activeVariant || activeVariant.stock_quantity <= 0
                  ? 'SKU Indisponível'
                  : addedFeedback
                  ? '✓ Adicionado à Sacola'
                  : 'Adicionar à Sacola'}
              </span>
              <span class="hanzo-btn-arrow text-xs sm:text-sm">↗</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openChatWithPrompt(
                  `Qual o tamanho ideal para mim na peça "${product.name}" (slug ${product.slug})? Pode consultar a tabela de medidas?`
                )
              }
              class="hanzo-btn-secondary w-full justify-between gap-3 text-left !text-xs sm:!text-sm"
            >
              <span>Dúvida no caimento? Consultar IA de Medidas</span>
              <span class="shrink-0 text-xs sm:text-sm text-[#ff2438]">✦</span>
            </button>
          </div>

          {/* Inline CEP Shipping Simulator */}
          <div class="border-t border-white/10 pt-4 sm:pt-5">
            <p class="mb-2 font-mono text-[10.5px] sm:text-[11px] uppercase tracking-widest text-white/45">
              Simular frete & prazo
            </p>
            <form onSubmit={handleQuoteShipping} class="flex gap-2">
              <input
                type="text"
                value={cep}
                onInput={(e) => setCep((e.currentTarget as HTMLInputElement).value)}
                placeholder="Seu CEP (ex: 01310-100)"
                maxLength={9}
                class="min-w-0 flex-1 rounded-full border border-white/15 bg-black/40 px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm text-white placeholder-white/35 outline-none focus:border-[#ee0b1f]/70"
              />
              <button
                type="submit"
                disabled={shippingLoading}
                class="rounded-full border border-white/15 bg-white/10 px-4 py-2 sm:px-5 sm:py-2.5 text-xs font-medium text-white hover:border-[#ee0b1f] hover:bg-[#ee0b1f] transition cursor-pointer"
              >
                {shippingLoading ? '...' : 'Calcular'}
              </button>
            </form>
            {shippingError && <p class="mt-2 text-xs text-[#ff4d5e]">{shippingError}</p>}
            {shippingQuote && (
              <div class="mt-3 space-y-2 rounded-2xl border border-white/10 bg-black/40 p-3.5 text-xs">
                <p class="font-mono text-[10px] uppercase tracking-wider text-white/50">
                  {shippingQuote.cep} · {shippingQuote.region}
                </p>
                {shippingQuote.options.map((opt) => (
                  <div key={opt.code} class="flex items-center justify-between text-white/85">
                    <span>
                      <strong>{opt.code}</strong> ({opt.estimated_days_min}–{opt.estimated_days_max} dias úteis)
                    </span>
                    <span class={opt.is_free ? 'font-semibold text-emerald-400' : 'font-mono'}>
                      {opt.is_free ? 'GRÁTIS' : formatBRL(opt.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Material & Hairline Size Guide Table */}
        <div class="hanzo-surface rounded-[20px] sm:rounded-[24px] p-5 sm:p-6 space-y-3.5 sm:space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-2.5 sm:pb-3">
            <span class="hanzo-eyebrow text-base sm:text-lg text-white/70">Especificações & Medidas</span>
            <span class="font-mono text-[10px] uppercase tracking-widest text-[#ff2438]">
              {product.size_guide_json?.unit || 'cm'}
            </span>
          </div>
          <p class="text-xs text-white/65">
            <strong class="text-white">Composição:</strong> {product.material}
          </p>
          {product.size_guide_json?.fit && (
            <p class="text-xs text-white/55">{product.size_guide_json.fit}</p>
          )}

          {sizeGuideEntries.length > 0 && (
            <div class="overflow-x-auto pt-1">
              <table class="w-full text-left font-mono text-[10px] sm:text-[11px]">
                <thead>
                  <tr class="border-b border-white/15 text-white/45">
                    <th class="py-2 pr-3">Tam</th>
                    {guideColumns.map((col) => (
                      <th key={col} class="py-2 pr-3">
                        {columnLabels[col] || col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.07] text-white/80">
                  {sizeGuideEntries.map(([sz, cols]) => (
                    <tr key={sz}>
                      <td class="py-2 pr-3 font-semibold text-white">{sz}</td>
                      {guideColumns.map((col) => (
                        <td key={col} class="py-2 pr-3">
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
