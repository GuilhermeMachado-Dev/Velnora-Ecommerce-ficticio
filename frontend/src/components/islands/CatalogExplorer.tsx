import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  CATEGORY_LABELS,
  FALLBACK_IMAGE,
  formatBRL,
  pixPrice,
  type ProductListItem,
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

export default function CatalogExplorer({ initialProducts }: Props) {
  const [category, setCategory] = useState<string>('todos');
  const [size, setSize] = useState<string>('Todos');
  const [search, setSearch] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number>(1600);
  const [sort, setSort] = useState<string>('featured');
  const [quickAddedId, setQuickAddedId] = useState<string | null>(null);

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

  function handleQuickAdd(e: Event, product: ProductListItem) {
    e.preventDefault();
    e.stopPropagation();

    const chosenVariant =
      (size !== 'Todos'
        ? product.variants.find((v) => v.size === size && v.stock_quantity > 0)
        : null) || product.variants.find((v) => v.stock_quantity > 0);

    if (!chosenVariant) return;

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
        image_url: chosenVariant.images_json?.[0] || product.primary_image || FALLBACK_IMAGE,
      },
      1,
      true
    );

    setQuickAddedId(product.id);
    setTimeout(() => setQuickAddedId((cur) => (cur === product.id ? null : cur)), 1600);
  }

  return (
    <div class="space-y-6">
      {/* Storefront Toolbar: Category Tabs + Search + Sort */}
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="no-scrollbar -mx-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                class={`shrink-0 px-4 py-2 text-[0.75rem] sm:text-[0.8125rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-velnora-forest text-velnora-cream border border-velnora-forest font-normal'
                    : 'bg-white/75 text-velnora-forest border border-velnora-forest/20 font-light hover:border-velnora-forest hover:bg-velnora-sand'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div class="auralis-form-bar flex w-full sm:w-auto items-center divide-x divide-velnora-forest/15">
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
              class="w-full sm:w-48 bg-transparent text-[0.8125rem] font-normal text-velnora-forest placeholder:text-velnora-forest/45 outline-none"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort((e.currentTarget as HTMLSelectElement).value)}
            aria-label="Ordenar produtos"
            class="bg-transparent px-3.5 py-2 text-[0.8125rem] font-normal text-velnora-forest outline-none cursor-pointer"
          >
            <option value="featured">Mais relevantes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Size & Price Filter Strip */}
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
                  : 'border border-velnora-forest/20 bg-white/75 text-velnora-forest font-light hover:border-velnora-forest'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-4">
          <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
            ATÉ <strong class="font-medium text-velnora-forest">{formatBRL(maxPrice)}</strong>
          </span>
          <input
            type="range"
            min="300"
            max="1600"
            step="50"
            value={maxPrice}
            onInput={(e) => setMaxPrice(Number((e.currentTarget as HTMLInputElement).value))}
            class="w-28 sm:w-32 accent-[#13463A] cursor-pointer"
          />
          <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
            {String(filtered.length).padStart(2, '0')} {filtered.length === 1 ? 'PRODUTO' : 'PRODUTOS'}
          </span>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div class="auralis-panel p-10 text-center space-y-3">
          <p class="auralis-counter text-[0.75rem] text-velnora-terracotta">NENHUM RESULTADO</p>
          <p class="text-base font-light text-velnora-forest">
            Nenhuma peça encontrada com os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('todos');
              setSize('Todos');
              setSearch('');
              setMaxPrice(1600);
            }}
            class="auralis-btn-glass mt-4"
          >
            Limpar Filtros
          </button>
        </div>
      ) : (
        <div class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((product) => {
            const firstInStock = product.variants.find((v) => v.stock_quantity > 0);
            const hasSoldOutVariant = product.variants.some((v) => v.stock_quantity === 0);
            const pixVal = pixPrice(product.min_price, 5);
            const installmentVal = Math.round((Number(product.min_price) / 6) * 100) / 100;
            const justAdded = quickAddedId === product.id;

            return (
              <article
                key={product.id}
                class="group flex flex-col border border-velnora-forest/15 bg-white text-velnora-forest transition-all duration-500 ease-auralis hover:-translate-y-1 hover:border-velnora-terracotta/60"
              >
                {/* Product Media + Quick Add */}
                <a
                  href={`/produtos/${product.slug}`}
                  class="relative block aspect-[4/5] w-full overflow-hidden bg-velnora-sand"
                >
                  <img
                    src={product.primary_image || FALLBACK_IMAGE}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                    }}
                    class="h-full w-full object-cover transition-transform duration-700 ease-auralis group-hover:scale-105"
                  />
                  {product.secondary_image && product.secondary_image !== product.primary_image && (
                    <img
                      src={product.secondary_image}
                      alt=""
                      loading="lazy"
                      aria-hidden="true"
                      class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                    />
                  )}

                  {/* Top Badges */}
                  <div class="absolute left-2 top-2 sm:left-2.5 sm:top-2.5 flex flex-wrap gap-1.5">
                    <span class="bg-velnora-forest/90 px-2 py-0.5 text-[0.625rem] font-light uppercase tracking-[0.12em] text-velnora-cream backdrop-blur-sm">
                      {CATEGORY_LABELS[product.category] || product.category}
                    </span>
                    {product.featured && (
                      <span class="hidden sm:inline-flex items-center gap-1 bg-velnora-terracotta px-2 py-0.5 text-[0.625rem] font-normal uppercase tracking-[0.1em] text-velnora-cream">
                        Destaque
                      </span>
                    )}
                  </div>

                  {/* Desktop Hover Quick-Add Bar */}
                  {firstInStock && (
                    <div class="hidden sm:block absolute inset-x-2.5 bottom-2.5 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        class="flex w-full items-center justify-between bg-velnora-forest px-3 py-2 text-[0.75rem] uppercase tracking-[0.08em] text-velnora-cream transition-colors hover:bg-velnora-terracotta cursor-pointer"
                      >
                        <span>
                          {justAdded
                            ? '✓ Adicionado'
                            : `+ Compra rápida (${
                                size !== 'Todos' && product.available_sizes.includes(size)
                                  ? size
                                  : firstInStock.size
                              })`}
                        </span>
                        <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  )}
                </a>

                {/* Product Details */}
                <div class="flex flex-1 flex-col justify-between p-3 sm:p-4">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5">
                        {product.available_colors.map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            class="h-2.5 w-2.5 border border-velnora-forest/30"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                      <span class="text-[0.625rem] font-light uppercase tracking-[0.08em] text-velnora-forest/60">
                        {hasSoldOutVariant ? 'Últimos tam.' : `${product.total_stock} em estoque`}
                      </span>
                    </div>

                    <a href={`/produtos/${product.slug}`} class="block mt-2">
                      <h3 class="line-clamp-2 text-[0.8125rem] sm:text-[0.9375rem] font-normal uppercase leading-[1.2] text-velnora-forest hover:text-velnora-terracotta transition-colors">
                        {product.name}
                      </h3>
                    </a>

                    <div class="mt-2 flex flex-wrap gap-1">
                      {product.available_sizes.slice(0, 5).map((sz) => (
                        <span
                          key={sz}
                          class="border border-velnora-forest/15 bg-velnora-cream px-1.5 py-0.5 text-[0.625rem] font-light tabular-nums text-velnora-forest/80"
                        >
                          {sz}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div class="mt-3 border-t border-velnora-forest/12 pt-2.5 space-y-2">
                    <div>
                      <div class="flex items-baseline justify-between gap-1">
                        <p class="text-[1rem] sm:text-[1.1875rem] font-normal leading-none tabular-nums text-velnora-forest">
                          {formatBRL(product.min_price)}
                        </p>
                        <span class="hidden sm:inline text-[0.6875rem] font-light text-velnora-forest/60">
                          6x {formatBRL(installmentVal)}
                        </span>
                      </div>
                      <p class="mt-1 font-sans text-[0.6875rem] font-medium text-velnora-terracotta">
                        {formatBRL(pixVal)} no Pix (-5%)
                      </p>
                    </div>

                    {firstInStock && (
                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        class="sm:hidden w-full bg-velnora-forest py-1.5 text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-cream cursor-pointer"
                      >
                        {justAdded ? '✓ Na sacola' : `+ Adicionar (${firstInStock.size})`}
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
