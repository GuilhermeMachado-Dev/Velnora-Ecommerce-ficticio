import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  CATEGORY_LABELS,
  FALLBACK_IMAGE,
  formatBRL,
  pixPrice,
  type ProductListItem,
  type ProductVariant,
} from '../../lib/api';
import { addToCart } from '../../stores/cartStore';

interface Props {
  initialProducts: ProductListItem[];
}

const CATEGORIES = [
  { key: 'todos', label: 'Toda Coleção' },
  { key: 'jaquetas', label: 'Jaquetas & Hoodies' },
  { key: 'camisetas', label: 'Camisetas' },
  { key: 'calcados', label: 'Calçados' },
  { key: 'acessorios', label: 'Acessórios' },
];

const QUICK_SIZES = ['Todos', 'P', 'M', 'G', 'GG', '40', '42', 'U'];
const SIZE_RANK: Record<string, number> = {
  PP: 1,
  P: 2,
  M: 3,
  G: 4,
  GG: 5,
  XG: 6,
  U: 99,
};

function compareSizes(a: string, b: string): number {
  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
  const rankA = SIZE_RANK[a.toUpperCase()] ?? 50;
  const rankB = SIZE_RANK[b.toUpperCase()] ?? 50;
  if (rankA !== rankB) return rankA - rankB;
  return a.localeCompare(b);
}

const DEFAULT_MAX_PRICE = 1600;

export default function CatalogExplorer({ initialProducts }: Props) {
  const [category, setCategory] = useState<string>('todos');
  const [size, setSize] = useState<string>('Todos');
  const [search, setSearch] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number>(DEFAULT_MAX_PRICE);
  const [sort, setSort] = useState<string>('featured');
  const [density, setDensity] = useState<'3' | '4'>('4');
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const [quickAddedMap, setQuickAddedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('cat');
    if (catParam && CATEGORIES.some((c) => c.key === catParam)) {
      setCategory(catParam);
    }

    const onSelectCat = (e: Event) => {
      const detail = (e as CustomEvent<{ category?: string }>).detail;
      if (detail?.category && CATEGORIES.some((c) => c.key === detail.category)) {
        setCategory(detail.category);
      }
    };
    window.addEventListener('bacchi:select-category', onSelectCat);
    return () => window.removeEventListener('bacchi:select-category', onSelectCat);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: initialProducts.length };
    for (const p of initialProducts) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [initialProducts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = initialProducts.filter((p) => {
      if (category !== 'todos' && p.category !== category) return false;
      if (Number(p.min_price) > maxPrice) return false;
      if (size !== 'Todos' && !p.available_sizes.includes(size)) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.material} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === 'price_asc') {
      sorted.sort((a, b) => Number(a.min_price) - Number(b.min_price));
    } else if (sort === 'price_desc') {
      sorted.sort((a, b) => Number(b.min_price) - Number(a.min_price));
    } else {
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return sorted;
  }, [initialProducts, category, size, search, maxPrice, sort]);

  const hasActiveFilters =
    category !== 'todos' ||
    size !== 'Todos' ||
    search.trim().length > 0 ||
    maxPrice < DEFAULT_MAX_PRICE;

  function resetAllFilters() {
    setCategory('todos');
    setSize('Todos');
    setSearch('');
    setMaxPrice(DEFAULT_MAX_PRICE);
  }

  function handleQuickAdd(
    e: Event,
    product: ProductListItem,
    explicitVariant?: ProductVariant | null
  ) {
    e.preventDefault();
    e.stopPropagation();

    const activeHex = selectedColors[product.id];
    const colorVariants = activeHex
      ? product.variants.filter((v) => v.color_hex === activeHex)
      : product.variants;

    const chosenVariant =
      explicitVariant ||
      (size !== 'Todos'
        ? colorVariants.find((v) => v.size === size && v.stock_quantity > 0) ||
          product.variants.find((v) => v.size === size && v.stock_quantity > 0)
        : null) ||
      colorVariants.find((v) => v.stock_quantity > 0) ||
      product.variants.find((v) => v.stock_quantity > 0);

    if (!chosenVariant || chosenVariant.stock_quantity <= 0) return;

    addToCart(
      {
        variant_id: chosenVariant.id,
        product_slug: product.slug,
        sku_code: chosenVariant.sku_code,
        name: product.name,
        color_name: chosenVariant.color_name,
        color_hex: chosenVariant.color_hex,
        size: chosenVariant.size,
        price: Number(chosenVariant.price),
        max_stock: chosenVariant.stock_quantity,
        weight_grams: chosenVariant.weight_grams || 600,
        image_url:
          chosenVariant.images_json?.[0] ||
          product.primary_image ||
          FALLBACK_IMAGE,
      },
      1,
      true
    );

    setQuickAddedMap((prev) => ({ ...prev, [product.id]: chosenVariant.size }));
    window.setTimeout(() => {
      setQuickAddedMap((prev) => {
        if (prev[product.id] !== chosenVariant.size) return prev;
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }, 1800);
  }

  function selectProductColor(productId: string, hex: string) {
    setSelectedColors((prev) => ({ ...prev, [productId]: hex }));
  }

  return (
    <div class="space-y-5">
      {/* Row 1: Category Tabs (with counts) + Search + Sort + Grid Density */}
      <div class="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div class="no-scrollbar -mx-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            const count = categoryCounts[cat.key] || 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                class={`inline-flex shrink-0 items-center gap-2 px-3.5 py-2 text-[0.75rem] sm:text-[0.8125rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-velnora-forest text-velnora-cream border border-velnora-forest font-normal'
                    : 'bg-white text-velnora-forest border border-velnora-forest/20 font-light hover:border-velnora-forest hover:bg-velnora-sand/70'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  class={`font-mono text-[0.625rem] tabular-nums ${
                    active ? 'text-velnora-terracotta-bright' : 'text-velnora-forest/45'
                  }`}
                >
                  {String(count).padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <div class="auralis-form-bar flex flex-1 sm:flex-none items-center divide-x divide-velnora-forest/15">
            <div class="flex flex-1 sm:flex-none items-center gap-2 px-3.5 py-2">
              <svg
                class="h-3.5 w-3.5 shrink-0 text-velnora-forest/55"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" stroke-linecap="round" />
              </svg>
              <input
                type="text"
                value={search}
                onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
                placeholder="Buscar produto ou tecido..."
                class="w-full sm:w-44 bg-transparent text-[0.8125rem] font-normal text-velnora-forest placeholder:text-velnora-forest/45 outline-none"
              />
              {search.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  class="flex h-4 w-4 shrink-0 items-center justify-center text-xs text-velnora-forest/55 hover:text-velnora-terracotta cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort((e.currentTarget as HTMLSelectElement).value)}
              aria-label="Ordenar produtos"
              class="bg-transparent px-3 py-2 text-[0.8125rem] font-normal text-velnora-forest outline-none cursor-pointer"
            >
              <option value="featured">Mais relevantes</option>
              <option value="price_asc">Menor preço</option>
              <option value="price_desc">Maior preço</option>
            </select>
          </div>

          {/* Desktop Grid Density Toggle (3 Editorial vs 4 Compacto) */}
          <div
            role="group"
            aria-label="Densidade da vitrine"
            class="hidden lg:inline-flex items-center border border-velnora-forest/20 bg-white p-1"
          >
            <button
              type="button"
              onClick={() => setDensity('3')}
              aria-pressed={density === '3'}
              title="Visualização editorial (3 colunas)"
              class={`flex h-7 w-7 items-center justify-center transition-colors cursor-pointer ${
                density === '3'
                  ? 'bg-velnora-forest text-velnora-cream'
                  : 'text-velnora-forest/55 hover:text-velnora-forest'
              }`}
            >
              <svg viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5" aria-hidden="true">
                <rect x="1.5" y="2.5" width="3.5" height="11" fill="currentColor" />
                <rect x="6.25" y="2.5" width="3.5" height="11" fill="currentColor" />
                <rect x="11" y="2.5" width="3.5" height="11" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setDensity('4')}
              aria-pressed={density === '4'}
              title="Visualização compacta (4 colunas)"
              class={`flex h-7 w-7 items-center justify-center transition-colors cursor-pointer ${
                density === '4'
                  ? 'bg-velnora-forest text-velnora-cream'
                  : 'text-velnora-forest/55 hover:text-velnora-forest'
              }`}
            >
              <svg viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5" aria-hidden="true">
                <rect x="1" y="2.5" width="2.5" height="11" fill="currentColor" />
                <rect x="4.8" y="2.5" width="2.5" height="11" fill="currentColor" />
                <rect x="8.6" y="2.5" width="2.5" height="11" fill="currentColor" />
                <rect x="12.5" y="2.5" width="2.5" height="11" fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Size & Price Filter Strip */}
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-y border-velnora-forest/15 py-3">
        <div class="no-scrollbar -mx-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
          <span class="mr-2 shrink-0 auralis-counter text-[0.6875rem] text-velnora-forest/65">
            TAMANHO:
          </span>
          {QUICK_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSize(s)}
              class={`shrink-0 px-2.5 py-1 text-[0.75rem] tabular-nums transition-colors cursor-pointer ${
                size === s
                  ? 'bg-velnora-terracotta text-velnora-cream border border-velnora-terracotta font-normal'
                  : 'border border-velnora-forest/20 bg-white text-velnora-forest font-light hover:border-velnora-forest'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-4">
          <div class="flex items-center gap-2.5">
            <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
              ATÉ <strong class="font-medium text-velnora-forest">{formatBRL(maxPrice)}</strong>
            </span>
            <input
              type="range"
              min="300"
              max={DEFAULT_MAX_PRICE}
              step="50"
              value={maxPrice}
              aria-label="Preço máximo"
              onInput={(e) => setMaxPrice(Number((e.currentTarget as HTMLInputElement).value))}
              class="w-24 sm:w-32 accent-[#6245A3] cursor-pointer"
            />
          </div>
          <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
            {String(filtered.length).padStart(2, '0')}{' '}
            {filtered.length === 1 ? 'PEÇA' : 'PEÇAS'}
          </span>
        </div>
      </div>

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div class="flex flex-wrap items-center gap-2 text-[0.6875rem]">
          <span class="auralis-counter text-[0.625rem] text-velnora-forest/55">
            FILTROS ATIVOS:
          </span>
          {category !== 'todos' && (
            <button
              type="button"
              onClick={() => setCategory('todos')}
              class="inline-flex items-center gap-1.5 border border-velnora-forest/20 bg-velnora-sand/70 px-2.5 py-1 uppercase tracking-[0.08em] text-velnora-forest hover:border-velnora-terracotta cursor-pointer"
            >
              <span>{CATEGORY_LABELS[category] || category}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          {size !== 'Todos' && (
            <button
              type="button"
              onClick={() => setSize('Todos')}
              class="inline-flex items-center gap-1.5 border border-velnora-forest/20 bg-velnora-sand/70 px-2.5 py-1 uppercase tracking-[0.08em] text-velnora-forest hover:border-velnora-terracotta cursor-pointer"
            >
              <span>Tam. {size}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          {search.trim().length > 0 && (
            <button
              type="button"
              onClick={() => setSearch('')}
              class="inline-flex items-center gap-1.5 border border-velnora-forest/20 bg-velnora-sand/70 px-2.5 py-1 tracking-[0.04em] text-velnora-forest hover:border-velnora-terracotta cursor-pointer"
            >
              <span>"{search.trim()}"</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          {maxPrice < DEFAULT_MAX_PRICE && (
            <button
              type="button"
              onClick={() => setMaxPrice(DEFAULT_MAX_PRICE)}
              class="inline-flex items-center gap-1.5 border border-velnora-forest/20 bg-velnora-sand/70 px-2.5 py-1 uppercase tracking-[0.08em] text-velnora-forest hover:border-velnora-terracotta cursor-pointer"
            >
              <span>Até {formatBRL(maxPrice)}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            class="ml-1 uppercase tracking-[0.1em] text-velnora-terracotta underline underline-offset-4 hover:text-velnora-forest cursor-pointer"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div class="auralis-panel p-10 text-center space-y-3">
          <p class="auralis-counter text-[0.75rem] text-velnora-terracotta">NENHUM RESULTADO</p>
          <p class="text-base font-light text-velnora-forest">
            Nenhuma peça encontrada com os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            class="auralis-btn-glass mt-4 cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      ) : (
        <div
          class={`grid grid-cols-2 gap-3 sm:gap-5 ${
            density === '3'
              ? 'lg:grid-cols-3'
              : 'lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filtered.map((product) => {
            const activeHex =
              selectedColors[product.id] ||
              product.available_colors[0]?.hex ||
              null;

            const colorVariants = activeHex
              ? product.variants.filter((v) => v.color_hex === activeHex)
              : product.variants;
            const scopedVariants = colorVariants.length > 0 ? colorVariants : product.variants;

            // Build complete canonical size grid across all colors of this product
            // so no size disappears when switching swatches in the catalog card.
            const allSizesSet = new Set<string>();
            for (const v of product.variants) {
              allSizesSet.add(v.size);
            }
            const allProductSizes = Array.from(allSizesSet).sort(compareSizes);
            const sizeOptions: { size: string; variant: ProductVariant | null; inStock: boolean }[] =
              allProductSizes.map((sz) => {
                const match = scopedVariants.find((v) => v.size === sz) || null;
                return {
                  size: sz,
                  variant: match,
                  inStock: Boolean(match && match.stock_quantity > 0),
                };
              });

            const firstInStock =
              scopedVariants.find((v) => v.stock_quantity > 0) ||
              product.variants.find((v) => v.stock_quantity > 0);

            const colorPrimaryImg =
              selectedColors[product.id] && scopedVariants[0]?.images_json?.[0]
                ? scopedVariants[0].images_json[0]
                : product.primary_image || FALLBACK_IMAGE;

            const colorSecondaryImg =
              selectedColors[product.id] && scopedVariants[0]?.images_json?.[1]
                ? scopedVariants[0].images_json[1]
                : product.secondary_image && product.secondary_image !== colorPrimaryImg
                  ? product.secondary_image
                  : null;

            const pixVal = pixPrice(product.min_price, 5);
            const installmentVal = Math.round((Number(product.min_price) / 6) * 100) / 100;
            const addedSize = quickAddedMap[product.id] || null;
            const isLowStock = product.total_stock > 0 && product.total_stock <= 5;
            const isSoldOut = product.total_stock === 0;

            return (
              <article
                key={product.id}
                class="group flex flex-col border border-velnora-forest/15 bg-white text-velnora-obsidian transition-all duration-500 ease-auralis hover:-translate-y-1 hover:border-velnora-royal/70"
              >
                {/* Product Media Wrapper (link separate from quick-add buttons for clean UX & HTML) */}
                <div class="relative aspect-[4/5] w-full overflow-hidden bg-velnora-sand">
                  <a
                    href={`/produtos/${product.slug}`}
                    data-velnora-cursor="VER PEÇA ↗"
                    class="block h-full w-full"
                  >
                    <img
                      src={colorPrimaryImg}
                      alt={product.name}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                      }}
                      class="h-full w-full object-cover transition-transform duration-700 ease-auralis group-hover:scale-105"
                    />
                    {colorSecondaryImg && (
                      <img
                        src={colorSecondaryImg}
                        alt=""
                        loading="lazy"
                        aria-hidden="true"
                        class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      />
                    )}
                  </a>

                  {/* Top Badges */}
                  <div class="pointer-events-none absolute left-2 top-2 sm:left-2.5 sm:top-2.5 flex flex-wrap gap-1.5">
                    <span class="bg-velnora-forest/90 px-2 py-0.5 text-[0.5625rem] sm:text-[0.625rem] font-light uppercase tracking-[0.12em] text-velnora-cream backdrop-blur-sm">
                      {CATEGORY_LABELS[product.category] || product.category}
                    </span>
                    {product.featured && (
                      <span class="hidden sm:inline-flex items-center gap-1 bg-velnora-terracotta px-2 py-0.5 text-[0.625rem] font-normal uppercase tracking-[0.1em] text-velnora-cream">
                        Destaque
                      </span>
                    )}
                  </div>

                  {/* Desktop Hover Quick-Add by Exact Size */}
                  {sizeOptions.length > 0 && !isSoldOut && (
                    <div class="hidden sm:block absolute inset-x-2.5 bottom-2.5 translate-y-3 opacity-0 transition-all duration-300 ease-auralis group-hover:translate-y-0 group-hover:opacity-100">
                      <div class="border border-velnora-light-lavender/20 bg-velnora-midnight/95 p-2.5 shadow-[0_12px_28px_rgba(23,18,31,0.35)] backdrop-blur-md">
                        <div class="mb-2 flex items-center justify-between">
                          <span
                            class={`text-[0.5625rem] uppercase tracking-[0.14em] ${
                              addedSize ? 'text-velnora-terracotta-bright font-medium' : 'text-velnora-cream/75'
                            }`}
                          >
                            {addedSize
                              ? `✓ Tam. ${addedSize} na sacola`
                              : 'Compra rápida · Tamanho'}
                          </span>
                          <span class="text-[0.5625rem] uppercase tracking-[0.1em] text-velnora-cream/55">
                            1 clique
                          </span>
                        </div>
                        <div class="flex flex-wrap gap-1">
                          {sizeOptions.map((opt) => (
                            <button
                              key={opt.size}
                              type="button"
                              disabled={!opt.inStock}
                              onClick={(e) => opt.variant && handleQuickAdd(e, product, opt.variant)}
                              title={
                                opt.inStock
                                  ? `Adicionar tamanho ${opt.size} à sacola`
                                  : `Tamanho ${opt.size} esgotado nesta cor`
                              }
                              class={`min-w-[2rem] flex-1 px-1.5 py-1 text-[0.6875rem] tabular-nums transition-colors ${
                                opt.inStock
                                  ? addedSize === opt.size
                                    ? 'bg-velnora-terracotta text-velnora-cream border border-velnora-terracotta cursor-pointer'
                                    : 'border border-velnora-cream/25 bg-velnora-cream/5 text-velnora-cream hover:border-velnora-terracotta hover:bg-velnora-terracotta cursor-pointer'
                                  : 'border border-velnora-cream/10 text-velnora-cream/30 line-through cursor-not-allowed'
                              }`}
                            >
                              {opt.size}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Product Details */}
                <div class="flex flex-1 flex-col justify-between p-3 sm:p-4">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      {/* Interactive Color Swatches */}
                      <div class="flex items-center gap-1.5">
                        {product.available_colors.map((c) => {
                          const isSelected = activeHex === c.hex;
                          return (
                            <button
                              key={c.hex}
                              type="button"
                              title={`Cor: ${c.name}`}
                              aria-label={`Selecionar cor ${c.name}`}
                              aria-pressed={isSelected}
                              onClick={() => selectProductColor(product.id, c.hex)}
                              onMouseEnter={() => selectProductColor(product.id, c.hex)}
                              class={`h-3.5 w-3.5 rounded-full border transition-transform cursor-pointer ${
                                isSelected
                                  ? 'scale-110 border-velnora-forest ring-1 ring-velnora-forest ring-offset-1 ring-offset-white'
                                  : 'border-velnora-forest/30 hover:scale-110'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          );
                        })}
                      </div>

                      {isSoldOut ? (
                        <span class="text-[0.625rem] uppercase tracking-[0.1em] text-velnora-forest/45">
                          Esgotado
                        </span>
                      ) : isLowStock ? (
                        <span class="inline-flex items-center gap-1 text-[0.625rem] font-medium uppercase tracking-[0.08em] text-velnora-terracotta">
                          <span class="h-1.5 w-1.5 rounded-full bg-velnora-terracotta" aria-hidden="true" />
                          Últimas unid.
                        </span>
                      ) : (
                        <span class="text-[0.625rem] font-light uppercase tracking-[0.08em] text-velnora-forest/55">
                          Pronta entrega
                        </span>
                      )}
                    </div>

                    <a href={`/produtos/${product.slug}`} class="block mt-2.5">
                      <h3 class="line-clamp-2 text-[0.8125rem] sm:text-[0.9375rem] font-normal uppercase leading-[1.25] text-velnora-forest hover:text-velnora-terracotta transition-colors">
                        {product.name}
                      </h3>
                    </a>

                    {product.material && (
                      <p class="mt-1 line-clamp-1 text-[0.6875rem] font-light text-velnora-forest/60">
                        {product.material}
                      </p>
                    )}
                  </div>

                  <div class="mt-3.5 border-t border-velnora-forest/10 pt-2.5 space-y-2">
                    <div>
                      <div class="flex items-baseline justify-between gap-1">
                        <p class="text-[1rem] sm:text-[1.125rem] font-normal leading-none tabular-nums text-velnora-forest">
                          {formatBRL(product.min_price)}
                        </p>
                        <span class="hidden sm:inline text-[0.6875rem] font-light text-velnora-forest/55">
                          6x {formatBRL(installmentVal)}
                        </span>
                      </div>
                      <p class="mt-1 font-sans text-[0.6875rem] font-medium text-velnora-terracotta">
                        {formatBRL(pixVal)} no Pix (-5%)
                      </p>
                    </div>

                    {/* Mobile Quick-Add */}
                    {firstInStock && !isSoldOut && (
                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        class="sm:hidden w-full bg-velnora-forest py-1.5 text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-cream transition-colors active:bg-velnora-terracotta cursor-pointer"
                      >
                        {addedSize ? `✓ Tam. ${addedSize} na sacola` : `+ Adicionar (${firstInStock.size})`}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
