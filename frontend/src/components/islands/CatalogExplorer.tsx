import { useMemo, useState } from 'preact/hooks';
import {
  CATEGORY_LABELS,
  FALLBACK_IMAGE,
  formatBRL,
  pixPrice,
  type ProductListItem,
} from '../../lib/api';

interface Props {
  initialProducts: ProductListItem[];
}

function CategoryGlyph({ name }: { name: string }) {
  switch (name) {
    case 'jaquetas':
      return (
        <svg class="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M8 4l4 2 4-2 4 4-2 4v8H6v-8L4 8l4-4z" stroke-linejoin="round" />
        </svg>
      );
    case 'camisetas':
      return (
        <svg class="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M9 4h6l4 3-2 4-2-1v10H9V10l-2 1-2-4 4-3z" stroke-linejoin="round" />
        </svg>
      );
    case 'calcados':
      return (
        <svg class="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M4 16l3-8h4l3 5h5a2 2 0 012 2v3H4v-2z" stroke-linejoin="round" />
        </svg>
      );
    case 'acessorios':
      return (
        <svg class="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="13" r="6" />
          <path d="M9 7l3-3 3 3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      );
    default:
      return (
        <svg class="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" stroke-linejoin="round" />
        </svg>
      );
  }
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

  return (
    <div class="space-y-6 sm:space-y-8">
      {/* Hanzo Service Chips Row (Horizontal swipe rail on mobile, wrap on desktop) */}
      <div class="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div class="no-scrollbar -mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                class={`shrink-0 flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 sm:py-1.5 sm:pl-1.5 sm:pr-4 text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-[#ee0b1f] text-white border border-[#ff4757] shadow-[0_8px_22px_rgba(238,11,31,0.34)]'
                    : 'bg-[#121218] text-white/75 border border-white/12 hover:border-[#ee0b1f]/55 hover:text-white'
                }`}
              >
                <span
                  class={`flex h-5 w-5 sm:h-7 sm:w-7 items-center justify-center rounded-full ${
                    active ? 'bg-black/30 text-white' : 'bg-[#1d1d26] text-[#ff2438]'
                  }`}
                >
                  <CategoryGlyph name={cat.key} />
                </span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Sort Controls */}
        <div class="flex w-full sm:w-auto items-center gap-2">
          <div class="flex flex-1 sm:flex-none items-center gap-2 rounded-full border border-white/12 bg-[#111116] px-3.5 py-2 sm:px-4 sm:py-2.5 focus-within:border-[#ee0b1f]/65 transition">
            <svg
              class="h-3.5 w-3.5 shrink-0 text-white/40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" stroke-linecap="round" />
            </svg>
            <input
              type="text"
              value={search}
              onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
              placeholder="Buscar peça ou material..."
              class="w-full sm:w-44 bg-transparent text-xs text-white placeholder-white/40 outline-none"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort((e.currentTarget as HTMLSelectElement).value)}
            aria-label="Ordenar produtos"
            class="rounded-full border border-white/12 bg-[#111116] px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs text-white/85 outline-none focus:border-[#ee0b1f]/65 cursor-pointer"
          >
            <option value="featured">Destaques</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Secondary Filter Strip: Sizes & Price Cap */}
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-y border-white/10 py-3">
        <div class="no-scrollbar -mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <span class="mr-1 shrink-0 font-mono text-[10px] uppercase tracking-widest text-white/45">
            Tam:
          </span>
          {QUICK_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSize(s)}
              class={`shrink-0 rounded-full px-2.5 py-1 sm:px-3 font-mono text-[11px] sm:text-xs transition cursor-pointer ${
                size === s
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.06] text-white/70 hover:bg-white/14 hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-3">
          <span class="font-mono text-[10.5px] sm:text-[11px] uppercase tracking-widest text-white/40">
            Até <strong class="text-white">{formatBRL(maxPrice)}</strong>
          </span>
          <input
            type="range"
            min="300"
            max="1600"
            step="50"
            value={maxPrice}
            onInput={(e) => setMaxPrice(Number((e.currentTarget as HTMLInputElement).value))}
            class="w-28 sm:w-32 accent-[#ee0b1f] cursor-pointer"
          />
          <span class="font-mono text-[10.5px] sm:text-[11px] text-white/45">
            {filtered.length} {filtered.length === 1 ? 'peça' : 'peças'}
          </span>
        </div>
      </div>

      {/* Hanzo Case-Study Style Product Grid */}
      {filtered.length === 0 ? (
        <div class="hanzo-surface rounded-[22px] p-10 text-center">
          <p class="hanzo-eyebrow text-xl text-[#ff2438]">Sem correspondência exata</p>
          <p class="mt-2 text-base sm:text-lg text-white">Nenhuma peça encontrada com esses filtros.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('todos');
              setSize('Todos');
              setSearch('');
              setMaxPrice(1600);
            }}
            class="hanzo-btn-secondary mt-5 !text-xs sm:!text-sm"
          >
            Limpar Filtros
          </button>
        </div>
      ) : (
        <div class="grid grid-cols-2 gap-2.5 sm:gap-7 lg:grid-cols-3">
          {filtered.map((product) => {
            const hasSoldOutVariant = product.variants.some((v) => v.stock_quantity === 0);
            const pixVal = pixPrice(product.min_price, 5);
            return (
              <a
                key={product.id}
                href={`/produtos/${product.slug}`}
                data-hanzo-cursor="VER PEÇA ↗"
                class="group hanzo-surface flex flex-col overflow-hidden rounded-[14px] sm:rounded-[20px] p-1.5 sm:p-3 transition-all duration-300 hover:-translate-y-1 hover:border-[#ee0b1f]/60 hover:shadow-[0_18px_40px_rgba(238,11,31,0.16)]"
              >
                {/* Media Frame 4:3 */}
                <div class="relative aspect-[4/5] sm:aspect-[4/3] w-full overflow-hidden rounded-[10px] sm:rounded-[16px] bg-[#09090c]">
                  <img
                    src={product.primary_image || FALLBACK_IMAGE}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                    }}
                    class="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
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

                  {/* Top floating pills */}
                  <div class="absolute left-1.5 top-1.5 sm:left-2.5 sm:top-2.5 flex flex-wrap gap-1 sm:gap-1.5">
                    <span class="rounded-full bg-black/75 px-2 py-0.5 sm:px-3 sm:py-1 font-mono text-[8px] sm:text-[10px] uppercase tracking-wider sm:tracking-widest text-white/90 backdrop-blur-md border border-white/10">
                      {CATEGORY_LABELS[product.category] || product.category}
                    </span>
                    {product.featured && (
                      <span class="hidden sm:inline rounded-full bg-[#ee0b1f]/90 px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-white shadow-[0_4px_14px_rgba(238,11,31,0.4)]">
                        Drop 04
                      </span>
                    )}
                  </div>

                  {/* Bottom hover action badge */}
                  <div class="hidden sm:block absolute bottom-3 right-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <span class="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-lg">
                      Ver detalhes ↗
                    </span>
                  </div>
                </div>

                {/* Info */}
                <div class="flex flex-1 flex-col justify-between px-1 sm:px-2 pt-2 sm:pt-4 pb-0.5 sm:pb-1">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      {/* Color swatches */}
                      <div class="flex items-center gap-1 sm:gap-1.5">
                        {product.available_colors.map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            class="h-2 w-2 sm:h-3.5 sm:w-3.5 rounded-full border border-white/35 shadow-inner"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <span class="hidden sm:inline ml-0.5 font-mono text-[10px] text-white/45">
                          {product.available_colors.length}{' '}
                          {product.available_colors.length === 1 ? 'cor' : 'cores'}
                        </span>
                      </div>

                      <span class="font-mono text-[8.5px] sm:text-[10px] text-white/45">
                        {hasSoldOutVariant ? 'Últimos tam.' : `${product.total_stock} un.`}
                      </span>
                    </div>

                    <h3 class="mt-1.5 sm:mt-2 line-clamp-2 text-[13px] leading-snug sm:text-[19px] sm:leading-normal font-medium tracking-tight text-white transition-colors group-hover:text-[#ff2438]">
                      {product.name}
                    </h3>
                    <p class="hidden sm:block mt-1 line-clamp-2 text-xs leading-relaxed text-white/50">
                      {product.material}
                    </p>
                  </div>

                  <div class="mt-2 sm:mt-3.5 flex items-end justify-between border-t border-white/10 pt-2 sm:pt-3">
                    <div>
                      <p class="hanzo-numeral text-[17px] sm:text-[28px] leading-none text-white">
                        {formatBRL(product.min_price)}
                      </p>
                      <p class="mt-1 font-mono text-[8.5px] sm:text-[10.5px] text-emerald-400">
                        {formatBRL(pixVal)} no Pix (-5%)
                      </p>
                    </div>

                    <div class="hidden sm:flex flex-wrap justify-end gap-1 max-w-[120px]">
                      {product.available_sizes.slice(0, 4).map((sz) => (
                        <span
                          key={sz}
                          class="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] text-white/65"
                        >
                          {sz}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
