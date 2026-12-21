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

const CATEGORIES = [
  { key: 'todos', label: 'Toda Coleção', icon: '✦' },
  { key: 'jaquetas', label: 'Jaquetas & Hoodies', icon: '◈' },
  { key: 'camisetas', label: 'Camisetas', icon: '▣' },
  { key: 'calcados', label: 'Calçados', icon: '▲' },
  { key: 'acessorios', label: 'Acessórios', icon: '◉' },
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
    <div class="space-y-8">
      {/* Hanzo Service Chips Row (Horizontal swipe rail on mobile, wrap on desktop) */}
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="no-scrollbar -mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                class={`shrink-0 flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-[#ee0b1f] text-white border border-[#ff4757] shadow-[0_8px_22px_rgba(238,11,31,0.34)]'
                    : 'bg-[#121218] text-white/75 border border-white/12 hover:border-[#ee0b1f]/55 hover:text-white'
                }`}
              >
                <span
                  class={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-xs ${
                    active ? 'bg-black/30 text-white' : 'bg-[#1d1d26] text-[#ff2438]'
                  }`}
                >
                  {cat.icon}
                </span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Sort Controls */}
        <div class="flex w-full sm:w-auto items-center gap-2.5">
          <div class="flex flex-1 sm:flex-none items-center gap-2 rounded-full border border-white/12 bg-[#111116] px-4 py-2.5 focus-within:border-[#ee0b1f]/65 transition">
            <span class="text-xs text-white/40">⌕</span>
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
            class="rounded-full border border-white/12 bg-[#111116] px-3.5 py-2.5 text-xs text-white/85 outline-none focus:border-[#ee0b1f]/65 cursor-pointer"
          >
            <option value="featured">Destaques</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Secondary Filter Strip: Sizes & Price Cap */}
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-y border-white/10 py-3.5">
        <div class="no-scrollbar -mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <span class="mr-1 shrink-0 font-mono text-[10.5px] uppercase tracking-widest text-white/45">
            Tam:
          </span>
          {QUICK_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSize(s)}
              class={`shrink-0 rounded-full px-3 py-1 font-mono text-xs transition cursor-pointer ${
                size === s
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.06] text-white/70 hover:bg-white/14 hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div class="flex items-center gap-3">
          <span class="font-mono text-[11px] uppercase tracking-widest text-white/40">
            Até <strong class="text-white">{formatBRL(maxPrice)}</strong>
          </span>
          <input
            type="range"
            min="300"
            max="1600"
            step="50"
            value={maxPrice}
            onInput={(e) => setMaxPrice(Number((e.currentTarget as HTMLInputElement).value))}
            class="w-32 accent-[#ee0b1f] cursor-pointer"
          />
          <span class="font-mono text-[11px] text-white/45">
            {filtered.length} {filtered.length === 1 ? 'peça' : 'peças'}
          </span>
        </div>
      </div>

      {/* Hanzo Case-Study Style Product Grid */}
      {filtered.length === 0 ? (
        <div class="hanzo-surface rounded-[26px] p-12 text-center">
          <p class="hanzo-eyebrow text-xl text-[#ff2438]">Sem correspondência exata</p>
          <p class="mt-2 text-lg text-white">Nenhuma peça encontrada com esses filtros.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('todos');
              setSize('Todos');
              setSearch('');
              setMaxPrice(1600);
            }}
            class="hanzo-btn-secondary mt-5 !text-sm"
          >
            Limpar Filtros
          </button>
        </div>
      ) : (
        <div class="grid grid-cols-1 gap-5 sm:gap-7 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => {
            const hasSoldOutVariant = product.variants.some((v) => v.stock_quantity === 0);
            const pixVal = pixPrice(product.min_price, 5);
            return (
              <a
                key={product.id}
                href={`/produtos/${product.slug}`}
                data-hanzo-cursor="VER PEÇA ↗"
                class="group hanzo-surface flex flex-col overflow-hidden rounded-[20px] p-3 transition-all duration-300 hover:-translate-y-1 hover:border-[#ee0b1f]/60 hover:shadow-[0_18px_40px_rgba(238,11,31,0.16)]"
              >
                {/* Media Frame 4:3 (Hanzo Case Study Ratio) */}
                <div class="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] bg-[#09090c]">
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
                  <div class="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <span class="rounded-full bg-black/75 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white/90 backdrop-blur-md border border-white/10">
                      {CATEGORY_LABELS[product.category] || product.category}
                    </span>
                    {product.featured && (
                      <span class="rounded-full bg-[#ee0b1f]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-white shadow-[0_4px_16px_rgba(238,11,31,0.45)]">
                        Drop 04
                      </span>
                    )}
                  </div>

                  {/* Bottom hover action badge */}
                  <div class="absolute bottom-3 right-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <span class="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-lg">
                      Ver detalhes ↗
                    </span>
                  </div>
                </div>

                {/* Info */}
                <div class="flex flex-1 flex-col justify-between px-2 pt-4 pb-1.5">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      {/* Color swatches */}
                      <div class="flex items-center gap-1.5">
                        {product.available_colors.map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            class="h-3.5 w-3.5 rounded-full border border-white/35 shadow-inner"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <span class="ml-1 font-mono text-[10px] text-white/45">
                          {product.available_colors.length}{' '}
                          {product.available_colors.length === 1 ? 'cor' : 'cores'}
                        </span>
                      </div>

                      <span class="font-mono text-[10px] text-white/45">
                        {hasSoldOutVariant ? 'Últimos tam.' : `${product.total_stock} un.`}
                      </span>
                    </div>

                    <h3 class="mt-2.5 text-[19px] font-medium tracking-tight text-white transition-colors group-hover:text-[#ff2438]">
                      {product.name}
                    </h3>
                    <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-white/50">
                      {product.material}
                    </p>
                  </div>

                  <div class="mt-4 flex items-end justify-between border-t border-white/10 pt-3.5">
                    <div>
                      <p class="hanzo-numeral text-[28px] leading-none text-white">
                        {formatBRL(product.min_price)}
                      </p>
                      <p class="mt-1 font-mono text-[10.5px] text-emerald-400">
                        {formatBRL(pixVal)} no Pix (-5%)
                      </p>
                    </div>

                    <div class="flex flex-wrap justify-end gap-1 max-w-[130px]">
                      {product.available_sizes.slice(0, 4).map((sz) => (
                        <span
                          key={sz}
                          class="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-white/65"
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
