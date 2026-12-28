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

  // Full canonical size grid across the product (size guide + all color variants)
  // so no size disappears or leaves an empty gap when switching colors.
  const allProductSizes = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const guideKeys = Object.keys(product.size_guide_json?.sizes || {});
    for (const sz of guideKeys) {
      if (!seen.has(sz)) {
        seen.add(sz);
        ordered.push(sz);
      }
    }
    for (const v of product.variants) {
      if (!seen.has(v.size)) {
        seen.add(v.size);
        ordered.push(v.size);
      }
    }
    return ordered;
  }, [product]);

  const firstAvailable = variantsOfColor.find((v) => v.stock_quantity > 0) || variantsOfColor[0];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(firstAvailable?.id || '');
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  // Interactive click-to-zoom state
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [zoomOrigin, setZoomOrigin] = useState<string>('50% 50%');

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

  const maxStock = activeVariant?.stock_quantity || 0;
  const safeQty = maxStock > 0 ? Math.min(quantity, maxStock) : 1;

  function handleSelectColor(colorName: string) {
    const prevSize = activeVariant?.size;
    setSelectedColor(colorName);
    setActiveImageIdx(0);
    setIsZoomed(false);
    setQuantity(1);
    const matching = product.variants.filter((v) => v.color_name === colorName);
    const sameSizeAvail = prevSize
      ? matching.find((v) => v.size === prevSize && v.stock_quantity > 0)
      : null;
    const nextAvail = sameSizeAvail || matching.find((v) => v.stock_quantity > 0) || matching[0];
    if (nextAvail) setSelectedVariantId(nextAvail.id);
  }

  function handleSelectVariant(variantId: string) {
    setSelectedVariantId(variantId);
    setQuantity(1);
  }

  function stepImage(delta: number) {
    if (gallery.length <= 1) return;
    setIsZoomed(false);
    setActiveImageIdx((cur) => (cur + delta + gallery.length) % gallery.length);
  }

  function handleGalleryMove(e: MouseEvent) {
    if (!isZoomed) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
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
      safeQty,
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
          total_weight_grams: (activeVariant?.weight_grams || 700) * safeQty,
          subtotal: Number(activeVariant?.price || 0) * safeQty,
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
  const totalPrice = priceNum * safeQty;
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
    <>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left: Editorial Interactive Gallery + Specifications */}
        <div class="lg:col-span-7 space-y-5">
          <div class="space-y-3">
            <div
              onClick={() => setIsZoomed((z) => !z)}
              onMouseMove={handleGalleryMove}
              onMouseLeave={() => setIsZoomed(false)}
              class={`group relative aspect-[4/4.3] w-full overflow-hidden border border-velnora-plum/15 bg-velnora-ice-lavender select-none ${
                isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              <img
                src={gallery[activeImageIdx] || gallery[0] || FALLBACK_IMAGE}
                alt={`${product.name} — ${selectedColor}`}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                }}
                style={{ transformOrigin: zoomOrigin }}
                class={`h-full w-full object-cover transition-transform duration-500 ease-auralis ${
                  isZoomed ? 'scale-[1.85]' : 'scale-100'
                }`}
              />

              {/* Top Left Badges: SKU + Low Stock */}
              <div class="pointer-events-none absolute left-3 top-3 sm:left-5 sm:top-5 flex flex-wrap gap-2">
                <span class="bg-velnora-midnight/90 px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-velnora-light-lavender backdrop-blur-sm">
                  {activeVariant?.sku_code}
                </span>
                {activeVariant && activeVariant.stock_quantity > 0 && activeVariant.stock_quantity <= 4 && (
                  <span class="inline-flex items-center gap-1.5 bg-velnora-lavender px-3 py-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-velnora-midnight">
                    Últimas {activeVariant.stock_quantity} un.
                  </span>
                )}
              </div>

              {/* Top Right Zoom Hint + Photo Counter */}
              <div class="pointer-events-none absolute right-3 top-3 sm:right-5 sm:top-5 flex items-center gap-2">
                {gallery.length > 1 && (
                  <span class="border border-white/20 bg-velnora-midnight/80 px-2.5 py-1 font-mono text-[0.625rem] tabular-nums text-white backdrop-blur-sm">
                    {String(activeImageIdx + 1).padStart(2, '0')} / {String(gallery.length).padStart(2, '0')}
                  </span>
                )}
                <span class="hidden sm:inline-flex items-center gap-1.5 border border-white/20 bg-velnora-midnight/80 px-2.5 py-1 text-[0.625rem] uppercase tracking-[0.12em] text-velnora-light-lavender backdrop-blur-sm">
                  {isZoomed ? 'Zoom ativo · Clique p/ sair' : 'Clique p/ ampliar'}
                </span>
              </div>

              {/* Prev / Next Gallery Arrows */}
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepImage(-1);
                    }}
                    class="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center border border-white/25 bg-velnora-midnight/75 text-sm text-white backdrop-blur-sm transition-all hover:border-velnora-lavender hover:bg-velnora-royal cursor-pointer"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima foto"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepImage(1);
                    }}
                    class="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center border border-white/25 bg-velnora-midnight/75 text-sm text-white backdrop-blur-sm transition-all hover:border-velnora-lavender hover:bg-velnora-royal cursor-pointer"
                  >
                    →
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {gallery.length > 1 && (
              <div class="flex gap-2.5 overflow-x-auto pb-1">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => {
                      setIsZoomed(false);
                      setActiveImageIdx(idx);
                    }}
                    class={`h-16 w-16 sm:h-24 sm:w-20 shrink-0 overflow-hidden border-2 transition-all cursor-pointer ${
                      activeImageIdx === idx
                        ? 'border-velnora-royal opacity-100'
                        : 'border-velnora-plum/15 opacity-55 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl} alt="" class="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specifications & Dynamic Size Guide Table (highlights selected size!) */}
          <div class="border border-velnora-plum/15 bg-white p-6 sm:p-7 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-velnora-plum/15 pb-3">
              <div>
                <span class="auralis-counter block text-[0.625rem] text-velnora-royal">
                  GUIA OFICIAL DE CAIMENTO
                </span>
                <h2 class="auralis-caps mt-1 text-[0.9375rem] text-velnora-plum">
                  Especificações &amp; Tabela de Medidas
                </h2>
              </div>
              <span class="border border-velnora-plum/15 bg-velnora-ice-lavender px-2.5 py-1 auralis-counter text-[0.625rem] text-velnora-plum">
                Unidade: {product.size_guide_json?.unit || 'cm'}
              </span>
            </div>

            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[0.8125rem] font-light text-velnora-muted">
              <p>
                <strong class="font-medium text-velnora-obsidian">Composição:</strong> {product.material}
              </p>
              {product.size_guide_json?.fit && (
                <p>
                  <strong class="font-medium text-velnora-obsidian">Modelagem:</strong>{' '}
                  {product.size_guide_json.fit}
                </p>
              )}
            </div>

            {sizeGuideEntries.length > 0 && (
              <div class="overflow-x-auto pt-1">
                <table class="w-full text-left font-mono text-[0.75rem]">
                  <thead>
                    <tr class="border-b border-velnora-plum/15 text-[0.6875rem] text-velnora-muted">
                      <th class="py-2.5 pr-3 font-medium uppercase">Tam</th>
                      {guideColumns.map((col) => (
                        <th key={col} class="py-2.5 pr-3 font-medium uppercase">
                          {columnLabels[col] || col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-velnora-plum/10">
                    {sizeGuideEntries.map(([sz, cols]) => {
                      const isCurrentSize = activeVariant?.size === sz;
                      return (
                        <tr
                          key={sz}
                          class={
                            isCurrentSize
                              ? 'bg-velnora-ice-lavender/90 text-velnora-plum'
                              : 'text-velnora-obsidian'
                          }
                        >
                          <td class="py-2.5 pl-2 pr-3 font-semibold">
                            <span class="inline-flex items-center gap-2">
                              <span>{sz}</span>
                              {isCurrentSize && (
                                <span class="bg-velnora-royal px-1.5 py-0.5 font-sans text-[0.5625rem] font-medium uppercase tracking-[0.1em] text-white">
                                  Atual
                                </span>
                              )}
                            </span>
                          </td>
                          {guideColumns.map((col) => (
                            <td
                              key={col}
                              class={`py-2.5 pr-3 ${
                                isCurrentSize ? 'font-medium text-velnora-plum' : 'font-light text-velnora-muted'
                              }`}
                            >
                              {cols[col]}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Buy Panel */}
        <div class="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <div class="border border-velnora-plum/15 bg-white p-6 sm:p-8 space-y-6">
            <div>
              <div class="flex items-center justify-between gap-3">
                <span class="auralis-counter text-[0.6875rem] text-velnora-royal">
                  VELNORA · COLEÇÃO ATUAL
                </span>
                <span class="inline-flex items-center gap-2 border border-velnora-plum/15 bg-velnora-pearl px-3 py-1 text-[0.625rem] font-normal uppercase tracking-[0.12em] text-velnora-plum">
                  <span class="auralis-dot" aria-hidden="true" />
                  Estoque Live
                </span>
              </div>
              <h1 class="auralis-h2 mt-3 text-[1.75rem] sm:text-[2.35rem] text-velnora-plum">
                {product.name}
              </h1>
              <p class="auralis-body mt-3 text-[0.875rem] leading-relaxed text-velnora-muted">
                {product.description}
              </p>
            </div>

            {/* Price Block */}
            <div class="border-y border-velnora-plum/15 py-5">
              <div class="flex flex-wrap items-baseline gap-3">
                <span class="text-[2rem] sm:text-[2.6rem] font-extralight leading-none tabular-nums text-velnora-plum">
                  {formatBRL(priceNum)}
                </span>
                <span class="border border-velnora-royal/30 bg-velnora-ice-lavender px-2.5 py-1 text-[0.75rem] font-medium text-velnora-royal">
                  {formatBRL(pixVal)} no Pix (-5%)
                </span>
              </div>
              <p class="mt-2.5 text-[0.8125rem] font-light text-velnora-muted">
                ou até <strong class="font-medium text-velnora-obsidian">6x de {formatBRL(installmentVal)}</strong> sem juros no cartão
              </p>
            </div>

            {/* Color Selector */}
            <div>
              <div class="mb-2.5 flex items-center justify-between">
                <span class="auralis-counter text-[0.6875rem] text-velnora-muted">COR SELECIONADA</span>
                <span class="text-[0.8125rem] font-normal uppercase tracking-[0.06em] text-velnora-plum">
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
                          ? 'border-velnora-plum bg-velnora-plum text-white font-normal'
                          : 'border-velnora-plum/20 bg-white text-velnora-plum font-light hover:border-velnora-royal'
                      }`}
                    >
                      <span
                        class="h-3 w-3 rounded-full border border-black/25"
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
                <span class="auralis-counter text-[0.6875rem] text-velnora-muted">TAMANHO DISPONÍVEL</span>
                {activeVariant && (
                  <span class="text-[0.75rem] font-light uppercase tracking-[0.08em] text-velnora-muted">
                    {activeVariant.stock_quantity > 0
                      ? `${activeVariant.stock_quantity} disponíveis`
                      : 'Esgotado'}
                  </span>
                )}
              </div>
              <div class="grid grid-cols-4 gap-2">
                {allProductSizes.map((sz) => {
                  const v = variantsOfColor.find((item) => item.size === sz) || null;
                  const isOut = !v || v.stock_quantity <= 0;
                  const isSelected = Boolean(v && activeVariant?.id === v.id);
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={isOut}
                      onClick={() => v && handleSelectVariant(v.id)}
                      title={
                        isOut
                          ? `Tamanho ${sz} esgotado nesta cor`
                          : `${v.stock_quantity} unidades disponíveis`
                      }
                      class={`flex flex-col items-center justify-center border py-2.5 text-[0.8125rem] tabular-nums transition-colors ${
                        isOut
                          ? 'border-velnora-plum/10 bg-velnora-pearl text-velnora-plum/35 cursor-not-allowed'
                          : isSelected
                          ? 'border-velnora-plum bg-velnora-plum text-white font-normal cursor-pointer'
                          : 'border-velnora-plum/20 bg-white text-velnora-plum font-light hover:border-velnora-royal cursor-pointer'
                      }`}
                    >
                      <span class={isOut ? 'line-through' : ''}>{sz}</span>
                      {isOut && (
                        <span class="mt-0.5 text-[0.5625rem] uppercase tracking-[0.1em] text-velnora-plum/45">
                          Esgotado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Primary Royal Violet CTA */}
            <div class="space-y-3 pt-1">
              <div class="flex items-stretch gap-2.5">
                {/* Quantity Stepper */}
                <div class="inline-flex items-center border border-velnora-plum/20 bg-velnora-pearl">
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    disabled={safeQty <= 1 || maxStock <= 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    class="flex h-full w-10 items-center justify-center text-base text-velnora-plum transition-colors hover:bg-velnora-ice-lavender disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <span class="w-9 text-center font-mono text-[0.875rem] tabular-nums text-velnora-plum">
                    {safeQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    disabled={safeQty >= maxStock || maxStock <= 0}
                    onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                    class="flex h-full w-10 items-center justify-center text-base text-velnora-plum transition-colors hover:bg-velnora-ice-lavender disabled:opacity-35 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {/* Primary CTA (Royal Violet #6245A3 + Pure White text) */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!activeVariant || maxStock <= 0}
                  class="flex flex-1 items-center justify-between bg-velnora-royal px-5 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-velnora-soft-violet disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>
                    {!activeVariant || maxStock <= 0
                      ? 'Tamanho Indisponível'
                      : addedFeedback
                      ? '✓ Adicionado à Sacola'
                      : safeQty > 1
                      ? `Adicionar (${formatBRL(totalPrice)})`
                      : 'Adicionar à Sacola'}
                  </span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  openChatWithPrompt(
                    `Qual o tamanho ideal para mim na peça "${product.name}" (slug ${product.slug})? Pode consultar a tabela de medidas?`
                  )
                }
                class="flex w-full items-center justify-between border border-velnora-plum/20 bg-velnora-ice-lavender/70 px-4 py-3 text-left text-[0.8125rem] font-normal text-velnora-plum transition-colors hover:border-velnora-royal hover:bg-velnora-ice-lavender cursor-pointer"
              >
                <span>Dúvida no caimento? Consultar IA de Medidas</span>
                <span class="auralis-dot" aria-hidden="true" />
              </button>

              {/* Micro-Trust Strip */}
              <div class="grid grid-cols-3 gap-2 border-t border-velnora-plum/10 pt-3 text-center text-[0.625rem] uppercase tracking-[0.08em] text-velnora-muted">
                <span class="border border-velnora-plum/10 bg-velnora-pearl py-1.5">Pix -5% OFF</span>
                <span class="border border-velnora-plum/10 bg-velnora-pearl py-1.5">Troca 30 dias</span>
                <span class="border border-velnora-plum/10 bg-velnora-pearl py-1.5">Frete R$ 299+</span>
              </div>
            </div>

            {/* Inline CEP Shipping Simulator */}
            <div class="border-t border-velnora-plum/15 pt-5">
              <p class="mb-2.5 auralis-counter text-[0.6875rem] text-velnora-muted">
                SIMULAR FRETE &amp; PRAZO
              </p>
              <form onSubmit={handleQuoteShipping} class="auralis-form-bar flex items-stretch">
                <input
                  type="text"
                  value={cep}
                  onInput={(e) => setCep((e.currentTarget as HTMLInputElement).value)}
                  placeholder="Seu CEP (ex: 01310-100)"
                  maxLength={9}
                  class="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-[0.875rem] font-normal text-velnora-obsidian placeholder:text-velnora-muted/70 outline-none"
                />
                <button
                  type="submit"
                  disabled={shippingLoading}
                  class="bg-velnora-plum px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.08em] text-white transition-colors hover:bg-velnora-royal cursor-pointer"
                >
                  {shippingLoading ? '...' : 'Calcular'}
                </button>
              </form>
              {shippingError && <p class="mt-2 text-xs text-red-700">{shippingError}</p>}
              {shippingQuote && (
                <div class="mt-3 space-y-2 border border-velnora-plum/15 bg-velnora-ice-lavender/70 p-3.5 text-xs">
                  <p class="auralis-counter text-[0.6875rem] text-velnora-muted">
                    {shippingQuote.cep} · {shippingQuote.region}
                  </p>
                  {shippingQuote.options.map((opt) => (
                    <div key={opt.code} class="flex items-center justify-between text-velnora-obsidian">
                      <span class="font-light">
                        <strong class="font-medium text-velnora-plum">{opt.code}</strong> ({opt.estimated_days_min}–{opt.estimated_days_max} dias úteis)
                      </span>
                      <span class={opt.is_free ? 'font-medium text-velnora-royal' : 'tabular-nums'}>
                        {opt.is_free ? 'GRÁTIS' : formatBRL(opt.price)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Buy Bar */}
      <div class="sm:hidden fixed inset-x-0 bottom-0 z-20 border-t border-velnora-plum/15 bg-white/95 px-4 py-3 backdrop-blur-md shadow-[0_-8px_24px_rgba(23,18,31,0.1)]">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="truncate text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-muted">
              {selectedColor} · Tam. {activeVariant?.size || '—'}
            </p>
            <p class="text-[1rem] font-normal leading-tight tabular-nums text-velnora-plum">
              {formatBRL(totalPrice)}{' '}
              <span class="text-[0.6875rem] font-medium text-velnora-royal">
                ({formatBRL(pixPrice(totalPrice, 5))} Pix)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!activeVariant || maxStock <= 0}
            class="shrink-0 bg-velnora-royal px-4 py-2.5 text-[0.75rem] font-normal uppercase tracking-[0.1em] text-white transition-colors active:bg-velnora-plum disabled:opacity-45 cursor-pointer"
          >
            {addedFeedback ? '✓ Na sacola' : '+ Sacola'}
          </button>
        </div>
      </div>
    </>
  );
}
