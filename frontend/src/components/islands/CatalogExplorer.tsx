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

const DEPARTMENT_SECTIONS = [
  {
    key: 'jaquetas',
    num: '01',
    title: 'Jaquetas & Hoodies',
    subtitle: 'Peças estruturadas e modelagem arquitetônica',
  },
  {
    key: 'camisetas',
    num: '02',
    title: 'Camisetas',
    subtitle: 'Algodão pima pesado de toque frio',
  },
  {
    key: 'calcados',
    num: '03',
    title: 'Calçados',
    subtitle: 'Couro premium e sola tratorada',
  },
  {
    key: 'acessorios',
    num: '04',
    title: 'Acessórios & Bolsas',
    subtitle: 'Detalhes funcionais de assinatura',
  },
] as const;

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
  const isNumA = !Number.isNaN(numA);
  const isNumB = !Number.isNaN(numB);
  if (isNumA && isNumB) return numA - numB;
  const rankA = isNumA ? 20 : (SIZE_RANK[a.toUpperCase()] ?? 50);
  const rankB = isNumB ? 20 : (SIZE_RANK[b.toUpperCase()] ?? 50);
  if (rankA !== rankB) return rankA - rankB;
  return a.localeCompare(b);
}

const DEFAULT_MAX_PRICE = 1600;

export default function CatalogExplorer({ initialProducts }: Props) {
  const [category, setCategory] = useState<string>('todos');
  const [sectionSizes, setSectionSizes] = useState<Record<string, string>>({});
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

  // Base global filtering (search, price, sort) — size is applied per department section
  const globallyFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = initialProducts.filter((p) => {
      if (category !== 'todos' && p.category !== category) return false;
      if (Number(p.min_price) > maxPrice) return false;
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
  }, [initialProducts, category, search, maxPrice, sort]);

  // Build the 4 independent department sections with their own real sizes & filtered items
  const visibleSections = useMemo(() => {
    return DEPARTMENT_SECTIONS.filter((sec) => category === 'todos' || sec.key === category)
      .map((sec) => {
        const allInCategory = initialProducts.filter((p) => p.category === sec.key);
        const sizesSet = new Set<string>();
        for (const p of allInCategory) {
          for (const sz of p.available_sizes || []) {
            sizesSet.add(sz);
          }
        }
        const availableSizes = Array.from(sizesSet).sort(compareSizes);
        const activeSize = sectionSizes[sec.key] || 'Todos';

        const baseProducts = globallyFiltered.filter((p) => p.category === sec.key);
        const products =
          activeSize !== 'Todos'
            ? baseProducts.filter((p) => p.available_sizes.includes(activeSize))
            : baseProducts;

        return {
          ...sec,
          availableSizes,
          activeSize,
          baseCount: baseProducts.length,
          products,
        };
      })
      .filter((sec) => sec.baseCount > 0 || category === sec.key);
  }, [initialProducts, globallyFiltered, category, sectionSizes]);

  const totalVisibleCount = useMemo(
    () => visibleSections.reduce((acc, s) => acc + s.products.length, 0),
    [visibleSections]
  );

  const activeSizeEntries = Object.entries(sectionSizes).filter(([, v]) => v && v !== 'Todos');
  const hasActiveFilters =
    category !== 'todos' ||
    activeSizeEntries.length > 0 ||
    search.trim().length > 0 ||
    maxPrice < DEFAULT_MAX_PRICE;

  function setSectionSize(sectionKey: string, nextSize: string) {
    setSectionSizes((prev) => ({ ...prev, [sectionKey]: nextSize }));
  }

  function resetAllFilters() {
    setCategory('todos');
    setSectionSizes({});
    setSearch('');
    setMaxPrice(DEFAULT_MAX_PRICE);
  }

  function handleQuickAdd(
    e: Event,
    product: ProductListItem,
    explicitVariant?: ProductVariant | null,
    sectionActiveSize?: string
  ) {
    e.preventDefault();
    e.stopPropagation();

    const activeHex = selectedColors[product.id];
    const colorVariants = activeHex
      ? product.variants.filter((v) => v.color_hex === activeHex)
      : product.variants;

    const preferredSize =
      sectionActiveSize && sectionActiveSize !== 'Todos' ? sectionActiveSize : null;

    const chosenVariant =
      explicitVariant ||
      (preferredSize
        ? colorVariants.find((v) => v.size === preferredSize && v.stock_quantity > 0) ||
          product.variants.find((v) => v.size === preferredSize && v.stock_quantity > 0)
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

  function renderProductCard(product: ProductListItem, activeSectionSize: string) {
    // If a size filter is active and the user hasn't manually clicked a color on this card,
    // auto-select the color that actually has that size in stock!
    const autoColorForSize =
      activeSectionSize !== 'Todos'
        ? product.variants.find(
            (v) => v.size === activeSectionSize && v.stock_quantity > 0
          )?.color_hex || null
        : null;

    const activeHex =
      selectedColors[product.id] ||
      autoColorForSize ||
      product.available_colors[0]?.hex ||
      null;

    const colorVariants = activeHex
      ? product.variants.filter((v) => v.color_hex === activeHex)
      : product.variants;
    const scopedVariants = colorVariants.length > 0 ? colorVariants : product.variants;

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
      (activeSectionSize !== 'Todos'
        ? scopedVariants.find((v) => v.size === activeSectionSize && v.stock_quantity > 0) ||
          product.variants.find((v) => v.size === activeSectionSize && v.stock_quantity > 0)
        : null) ||
      scopedVariants.find((v) => v.stock_quantity > 0) ||
      product.variants.find((v) => v.stock_quantity > 0);

    const hasCustomOrAutoColor = Boolean(selectedColors[product.id] || autoColorForSize);

    const colorPrimaryImg =
      hasCustomOrAutoColor && scopedVariants[0]?.images_json?.[0]
        ? scopedVariants[0].images_json[0]
        : product.primary_image || FALLBACK_IMAGE;

    const colorSecondaryImg =
      hasCustomOrAutoColor && scopedVariants[0]?.images_json?.[1]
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
            {product.featured && (
              <span class="bg-velnora-terracotta px-2 py-0.5 text-[0.5625rem] sm:text-[0.625rem] font-normal uppercase tracking-[0.1em] text-velnora-cream">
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
              <h4 class="line-clamp-2 text-[0.8125rem] sm:text-[0.9375rem] font-normal uppercase leading-[1.25] text-velnora-forest hover:text-velnora-terracotta transition-colors">
                {product.name}
              </h4>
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
                onClick={(e) => handleQuickAdd(e, product, firstInStock, activeSectionSize)}
                class="sm:hidden w-full bg-velnora-forest py-1.5 text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-cream transition-colors active:bg-velnora-terracotta cursor-pointer"
              >
                {addedSize ? `✓ Tam. ${addedSize} na sacola` : `+ Adicionar (${firstInStock.size})`}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div class="space-y-5">
      {/* Global Storefront Controls: Department Tabs + Search + Sort + Price + Density */}
      <div class="space-y-3 border-b border-velnora-forest/15 pb-4">
        <div class="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.key;
              const count = categoryCounts[cat.key] || 0;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  class={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[0.6875rem] sm:text-[0.8125rem] uppercase tracking-[0.06em] sm:tracking-[0.08em] transition-colors cursor-pointer ${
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

            {/* Desktop Grid Density Toggle */}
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

        {/* Price Range & Total Count */}
        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div class="flex items-center gap-3">
            <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
              FAIXA DE PREÇO · ATÉ{' '}
              <strong class="font-medium text-velnora-forest">{formatBRL(maxPrice)}</strong>
            </span>
            <input
              type="range"
              min="300"
              max={DEFAULT_MAX_PRICE}
              step="50"
              value={maxPrice}
              aria-label="Preço máximo"
              onInput={(e) => setMaxPrice(Number((e.currentTarget as HTMLInputElement).value))}
              class="w-28 sm:w-36 accent-[#6245A3] cursor-pointer"
            />
          </div>

          <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
            {String(totalVisibleCount).padStart(2, '0')}{' '}
            {totalVisibleCount === 1 ? 'PEÇA EXIBIDA' : 'PEÇAS EXIBIDAS'}
          </span>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div class="flex flex-wrap items-center gap-2 pt-1 text-[0.6875rem]">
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
            {activeSizeEntries.map(([secKey, sz]) => (
              <button
                key={`${secKey}-${sz}`}
                type="button"
                onClick={() => setSectionSize(secKey, 'Todos')}
                class="inline-flex items-center gap-1.5 border border-velnora-forest/20 bg-velnora-sand/70 px-2.5 py-1 uppercase tracking-[0.08em] text-velnora-forest hover:border-velnora-terracotta cursor-pointer"
              >
                <span>
                  {CATEGORY_LABELS[secKey] || secKey}: Tam. {sz}
                </span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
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
      </div>

      {/* 4 Dedicated Department Sections */}
      {visibleSections.length === 0 ? (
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
        <div class="space-y-10 sm:space-y-12">
          {visibleSections.map((sec) => {
            const showSizeBar = sec.availableSizes.length > 1;
            const singleSizeLabel =
              sec.availableSizes.length === 1 ? sec.availableSizes[0] : null;

            return (
              <div key={sec.key} class="space-y-4">
                {/* Department Shelf Header + Its Own Dedicated Size Filter */}
                <div class="flex flex-col gap-3 border-b border-velnora-plum/15 pb-3.5 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h3 class="auralis-h2 text-[1.35rem] sm:text-[1.85rem] text-velnora-plum">
                      {sec.title}
                    </h3>
                    <p class="mt-0.5 text-[0.8125rem] font-light text-velnora-muted">
                      {sec.subtitle}
                    </p>
                  </div>

                  {/* Per-Section Size Pills */}
                  {showSizeBar ? (
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="mr-1 auralis-counter text-[0.625rem] text-velnora-muted">
                        TAMANHO:
                      </span>
                      {['Todos', ...sec.availableSizes].map((sz) => {
                        const active = sec.activeSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSectionSize(sec.key, sz)}
                            class={`min-w-[2.1rem] px-2.5 py-1 text-[0.75rem] tabular-nums transition-colors cursor-pointer ${
                              active
                                ? 'border border-velnora-royal bg-velnora-royal text-white font-normal'
                                : 'border border-velnora-plum/20 bg-white text-velnora-plum font-light hover:border-velnora-royal'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  ) : singleSizeLabel ? (
                    <span class="w-fit border border-velnora-plum/15 bg-velnora-ice-lavender px-3 py-1 auralis-counter text-[0.625rem] text-velnora-plum">
                      {singleSizeLabel === 'U' ? 'TAMANHO ÚNICO (U)' : `TAMANHO ${singleSizeLabel}`}
                    </span>
                  ) : null}
                </div>

                {/* Department Product Grid */}
                {sec.products.length === 0 ? (
                  <div class="border border-velnora-plum/15 bg-white p-6 text-center space-y-2">
                    <p class="text-sm font-light text-velnora-muted">
                      Nenhuma peça de <strong>{sec.title}</strong> disponível no tamanho{' '}
                      <strong>{sec.activeSize}</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSectionSize(sec.key, 'Todos')}
                      class="text-xs uppercase tracking-[0.1em] text-velnora-royal underline underline-offset-4 cursor-pointer"
                    >
                      Ver todos os tamanhos de {sec.title}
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
                    {sec.products.map((product) =>
                      renderProductCard(product, sec.activeSize)
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
