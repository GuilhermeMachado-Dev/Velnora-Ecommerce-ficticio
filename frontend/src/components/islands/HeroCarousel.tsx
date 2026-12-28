import { useEffect, useState } from 'preact/hooks';
import {
  CATEGORY_LABELS,
  FALLBACK_IMAGE,
  formatBRL,
  pixPrice,
  type ProductListItem,
} from '../../lib/api';
import { openChatWithPrompt } from '../../stores/chatStore';

interface Props {
  products: ProductListItem[];
}

const SLIDE_DURATION_MS = 6500;

const SLIDE_TABS = [
  { id: 0, num: '01', shortLabel: 'Benefícios', label: 'Pagamento & Benefícios' },
  { id: 1, num: '02', shortLabel: 'Ofertas', label: 'Promoções do Dia' },
  { id: 2, num: '03', shortLabel: 'Destaques', label: 'Peças em Destaque' },
];

const TICKER_ITEMS = [
  'VELNORA · DROP 04',
  '5% OFF NO PIX',
  'ALGODÃO PIMA 280G',
  'FRETE GRÁTIS ACIMA DE R$ 299',
  'ESTOQUE EM TEMPO REAL',
  'ATÉ 6X SEM JUROS',
  'CONSULTOR DE MEDIDAS IA 24/7',
];

export default function HeroCarousel({ products }: Props) {
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);

  const featuredProducts = products.filter((p) => p.featured);
  const highlightList = (featuredProducts.length >= 3 ? featuredProducts : products).slice(0, 3);
  const mainFeatured = highlightList[0] || null;
  const sideFeatured = highlightList.slice(1, 3);

  // Daily promo picks (sorted by best Pix savings / highest value or distinct items)
  const promoList = [...products]
    .sort((a, b) => Number(b.min_price) - Number(a.min_price))
    .slice(0, 3);
  const mainPromo = promoList[0] || mainFeatured;
  const sidePromos = promoList.slice(1, 3);

  // Auto-advance timer with smooth progress bar (pauses on hover)
  useEffect(() => {
    if (paused) return;
    const tickMs = 65;
    const step = (tickMs / SLIDE_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setActiveSlide((cur) => (cur + 1) % SLIDE_TABS.length);
          return 0;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [paused, activeSlide]);

  function goToSlide(idx: number) {
    setActiveSlide((idx + SLIDE_TABS.length) % SLIDE_TABS.length);
    setProgress(0);
  }

  return (
    <div
      class="velnora-hero-stage text-velnora-cream"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Auralis Atmospheric Light Leaks + Architectural Wireframe Grid */}
      <div class="velnora-hero-grid" aria-hidden="true" />
      <img
        src="/images/auralis/light_1.png"
        alt=""
        aria-hidden="true"
        class="velnora-hero-light velnora-hero-light--a"
      />
      <img
        src="/images/auralis/light_2.png"
        alt=""
        aria-hidden="true"
        class="velnora-hero-light velnora-hero-light--b"
      />

      {/* Oversized VELNORA Watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        fill="none"
        class="pointer-events-none absolute -right-16 -bottom-16 h-[320px] w-[320px] opacity-[0.06] sm:h-[440px] sm:w-[440px]"
      >
        <path d="M10 18H21.5L30.5 39.5L26 48.5L10 18Z" fill="#F4F2F6" />
        <path d="M26 48.5L32.5 36.2C36 29.8 41.2 25.4 48.2 24.4L34.2 52L26 48.5Z" fill="#F4F2F6" />
        <path
          d="M29.8 34.8C32.2 25.5 40.5 18.2 54 14.5C50.6 20.8 48.2 24.2 46.8 26.2C40.2 26.5 34.4 29.4 29.8 34.8Z"
          fill="#A995DC"
        />
      </svg>

      {/* Main Stage Content */}
      <div class="relative z-10 mx-auto max-w-[1440px] px-5 pt-5 pb-7 sm:px-6 sm:pt-8 sm:pb-10 md:px-[1.875rem] lg:pt-10 lg:pb-12">
        {/* Top Interactive Carousel Navigation Strip */}
        <div class="flex flex-col gap-3 border-b border-velnora-cream/15 pb-3 sm:pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div class="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-3">
            {SLIDE_TABS.map((tab) => {
              const isActive = activeSlide === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToSlide(tab.id)}
                  class={`relative overflow-hidden border px-2 py-1.5 sm:px-4 sm:py-2 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'border-velnora-terracotta-bright bg-velnora-cream/[0.11] text-velnora-cream'
                      : 'border-velnora-cream/15 bg-velnora-cream/[0.03] text-velnora-cream/60 hover:border-velnora-cream/35 hover:text-velnora-cream'
                  }`}
                >
                  <div class="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
                    <span
                      class={`font-mono text-[0.625rem] sm:text-[0.6875rem] ${
                        isActive ? 'text-velnora-lavender' : 'text-velnora-cream/45'
                      }`}
                    >
                      {tab.num}
                    </span>
                    <span class="sm:hidden truncate text-[0.625rem] uppercase tracking-[0.06em]">
                      {tab.shortLabel}
                    </span>
                    <span class="hidden sm:inline truncate text-[0.75rem] uppercase tracking-[0.08em]">
                      {tab.label}
                    </span>
                  </div>
                  {/* Live Auto-Progress Line */}
                  <span class="absolute inset-x-0 bottom-0 h-[2px] bg-velnora-cream/10">
                    <span
                      class="block h-full bg-velnora-terracotta-bright transition-[width] duration-75 ease-linear"
                      style={{ width: isActive ? `${progress}%` : '0%' }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Prev / Next + Status */}
          <div class="hidden sm:flex items-center gap-3">
            <span class="auralis-counter text-[0.625rem] text-velnora-cream/60">
              {paused ? 'PAUSADO' : 'AUTO'} · 0{activeSlide + 1} / 03
            </span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToSlide(activeSlide - 1)}
                aria-label="Slide anterior"
                class="flex h-8 w-8 items-center justify-center border border-velnora-cream/20 bg-velnora-cream/[0.05] text-xs text-velnora-cream transition-colors hover:border-velnora-terracotta-bright hover:bg-velnora-terracotta cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => goToSlide(activeSlide + 1)}
                aria-label="Próximo slide"
                class="flex h-8 w-8 items-center justify-center border border-velnora-cream/20 bg-velnora-cream/[0.05] text-xs text-velnora-cream transition-colors hover:border-velnora-terracotta-bright hover:bg-velnora-terracotta cursor-pointer"
              >
                →
              </button>
            </div>
          </div>
        </div>

        {/* ===================================================================
            SLIDE 01 · INFORMAÇÕES DE PAGAMENTO & BENEFÍCIOS
           =================================================================== */}
        {activeSlide === 0 && (
          <div
            key="slide-0"
            class="mt-4 sm:mt-8 lg:mt-10 grid lg:min-h-[460px] grid-cols-1 gap-5 sm:gap-10 lg:grid-cols-12 lg:items-center auralis-enter"
          >
            <div class="lg:col-span-7 space-y-3.5 sm:space-y-6">
              <span class="inline-flex items-center gap-2 border border-velnora-cream/20 bg-velnora-cream/[0.06] px-2.5 py-0.5 sm:px-3 sm:py-1 auralis-counter text-[0.5625rem] sm:text-[0.6875rem] text-velnora-lavender">
                <span class="auralis-dot" aria-hidden="true" />
                01 · CONDIÇÕES DE PAGAMENTO VELNORA
              </span>

              <h1 class="space-y-0.5 sm:space-y-1">
                <span class="block auralis-display text-[1.65rem] sm:text-[3.4rem] xl:text-[4.3rem] leading-[1.03] text-velnora-cream">
                  COMPRA SEGURA
                </span>
                <span class="relative inline-block velnora-serif text-[2.1rem] sm:text-[4.4rem] xl:text-[5.25rem] leading-[0.95] text-velnora-lavender">
                  sem fricção
                </span>
                <span class="block pt-0.5 sm:pt-1 auralis-display text-[1.6rem] sm:text-[3.2rem] xl:text-[4rem] leading-[1.04] text-velnora-cream">
                  DO PIX À ENTREGA.
                </span>
              </h1>

              <p class="auralis-body max-w-[48ch] text-[0.8125rem] sm:text-[1.0625rem] line-clamp-2 sm:line-clamp-none text-velnora-cream/80">
                Pague no Pix com 5% de desconto automático ou parcele em até 6x sem juros no cartão. Compras acima de R$ 299 ganham Frete Grátis PAC para todo o Brasil.
              </p>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 pt-1">
                <a href="#colecao" class="velnora-btn-magnetic sm:min-w-[15rem]">
                  <span>Comprar com 5% OFF</span>
                  <span class="velnora-arrow-chip" aria-hidden="true">↗</span>
                </a>
                <button
                  type="button"
                  onClick={() => openChatWithPrompt('Simule o frete para o CEP 01310-100')}
                  class="velnora-emerald-glass inline-flex items-center justify-center gap-3 px-5 py-2.5 sm:px-6 sm:py-3.5 text-[0.75rem] sm:text-[0.8125rem] uppercase tracking-[0.08em] text-velnora-cream transition-all hover:border-velnora-terracotta-bright hover:bg-velnora-cream/15 cursor-pointer"
                >
                  <span>Simular Frete pelo CEP</span>
                  <span class="auralis-dot" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right: Architectural Payment Matrix Card */}
            <div class="lg:col-span-5">
              <div class="border border-velnora-cream/20 bg-velnora-midnight/85 p-4 sm:p-8 shadow-[0_0_0_6px_rgba(216,205,240,0.06),0_24px_56px_rgba(0,0,0,0.42)] backdrop-blur-md space-y-3.5 sm:space-y-6">
                <div class="flex items-end justify-between border-b border-velnora-cream/15 pb-3 sm:pb-5">
                  <div>
                    <span class="auralis-counter text-[0.5625rem] sm:text-[0.625rem] text-velnora-lavender">PAGAMENTO VIA PIX</span>
                    <p class="auralis-display mt-0.5 sm:mt-1 text-[2.25rem] sm:text-[4.25rem] leading-none text-velnora-cream">
                      5% OFF
                    </p>
                  </div>
                  <span class="border border-velnora-terracotta/50 bg-velnora-terracotta/20 px-2.5 py-1 sm:px-3 sm:py-1.5 auralis-counter text-[0.5625rem] sm:text-[0.625rem] text-velnora-lavender">
                    AUTOMÁTICO
                  </span>
                </div>

                <div class="grid grid-cols-2 gap-2 sm:gap-3">
                  {[
                    { code: 'PIX', title: '5% de Desconto', sub: 'Aprovação instantânea + QR Code' },
                    { code: 'CARTÃO', title: 'Até 6x sem juros', sub: 'Parcelamento direto no checkout' },
                    { code: 'ENVIO', title: 'Frete Grátis', sub: 'PAC grátis acima de R$ 299' },
                    { code: 'TROCA', title: '30 Dias Grátis', sub: 'Primeira troca descomplicada' },
                  ].map((item) => (
                    <div
                      key={item.code}
                      class="border border-velnora-cream/15 bg-velnora-cream/[0.04] p-2.5 sm:p-3.5"
                    >
                      <span class="auralis-counter text-[0.5625rem] text-velnora-lavender">{item.code}</span>
                      <p class="mt-0.5 sm:mt-1 text-xs sm:text-sm font-normal uppercase text-velnora-cream">{item.title}</p>
                      <p class="hidden sm:block mt-1 text-[0.75rem] font-light text-velnora-cream/65">{item.sub}</p>
                    </div>
                  ))}
                </div>

                <div class="hidden sm:flex items-center justify-between border-t border-velnora-cream/15 pt-4 text-xs text-velnora-cream/75">
                  <span>Ambiente seguro · Estoque em tempo real</span>
                  <span class="text-velnora-lavender">★★★★★ 4.9</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            SLIDE 02 · PROMOÇÕES DO DIA
           =================================================================== */}
        {activeSlide === 1 && (
          <div
            key="slide-1"
            class="mt-4 sm:mt-8 lg:mt-10 grid lg:min-h-[460px] grid-cols-1 gap-5 sm:gap-10 lg:grid-cols-12 lg:items-center auralis-enter"
          >
            <div class="lg:col-span-6 space-y-3.5 sm:space-y-6">
              <span class="inline-flex items-center gap-2 border border-velnora-terracotta-bright/50 bg-velnora-terracotta/20 px-2.5 py-0.5 sm:px-3 sm:py-1 auralis-counter text-[0.5625rem] sm:text-[0.6875rem] text-velnora-light-lavender">
                <span class="auralis-dot" aria-hidden="true" />
                02 · PROMOÇÕES DO DIA · PIX -5%
              </span>

              <h1 class="space-y-0.5 sm:space-y-1">
                <span class="block auralis-display text-[1.65rem] sm:text-[3.4rem] xl:text-[4.25rem] leading-[1.03] text-velnora-cream">
                  SELEÇÃO COM
                </span>
                <span class="block velnora-serif text-[2.1rem] sm:text-[4.4rem] xl:text-[5.25rem] leading-[0.95] text-velnora-lavender">
                  desconto exclusivo
                </span>
                <span class="block pt-0.5 sm:pt-1 auralis-display text-[1.6rem] sm:text-[3.2rem] xl:text-[4rem] leading-[1.04] text-velnora-cream">
                  HOJE NO PIX.
                </span>
              </h1>

              <p class="auralis-body max-w-[46ch] text-[0.8125rem] sm:text-[1.0625rem] line-clamp-2 sm:line-clamp-none text-velnora-cream/80">
                Peças selecionadas da coleção VELNORA com 5% OFF imediato no Pix e Frete Grátis PAC desbloqueado. Estoque limitado por tamanho.
              </p>

              {/* Daily Offer Mini Strip (Desktop / Tablet only to keep mobile compact) */}
              <div class="hidden sm:grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {sidePromos.map((item) => {
                  const pVal = pixPrice(item.min_price, 5);
                  const savings = Math.max(0, Number(item.min_price) - pVal);
                  return (
                    <a
                      key={item.id}
                      href={`/produtos/${item.slug}`}
                      data-velnora-cursor="APROVEITAR ↗"
                      class="group flex items-center gap-3 border border-velnora-cream/20 bg-velnora-cream/[0.06] p-2.5 backdrop-blur-md transition-all hover:border-velnora-terracotta-bright hover:bg-velnora-cream/[0.12]"
                    >
                      <img
                        src={item.primary_image || FALLBACK_IMAGE}
                        alt={item.name}
                        class="h-16 w-14 shrink-0 object-cover bg-velnora-midnight"
                      />
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-xs font-normal uppercase text-velnora-cream">
                          {item.name}
                        </p>
                        <div class="mt-1 flex items-baseline gap-2">
                          <span class="text-sm font-medium tabular-nums text-velnora-lavender">
                            {formatBRL(pVal)}
                          </span>
                          <span class="text-[0.6875rem] line-through text-velnora-cream/45">
                            {formatBRL(item.min_price)}
                          </span>
                        </div>
                        <span class="block text-[0.625rem] uppercase tracking-[0.08em] text-velnora-cream/65">
                          Economize {formatBRL(savings)} no Pix
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <a href="#colecao" class="velnora-btn-magnetic sm:min-w-[15rem]">
                  <span>Ver Todas as Ofertas</span>
                  <span class="velnora-arrow-chip" aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            {/* Right: Main Daily Promo Card */}
            <div class="lg:col-span-6">
              {mainPromo && (
                <a
                  href={`/produtos/${mainPromo.slug}`}
                  data-velnora-cursor="COMPRAR COM -5% ↗"
                  class="group relative block overflow-hidden border border-velnora-lavender/45 bg-velnora-midnight shadow-[0_0_0_6px_rgba(169,149,220,0.16),0_24px_56px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-auralis hover:-translate-y-1"
                >
                  <div class="relative aspect-[16/10] sm:aspect-[4/3.6] w-full overflow-hidden">
                    <img
                      src={mainPromo.primary_image || FALLBACK_IMAGE}
                      alt={mainPromo.name}
                      class="h-full w-full object-cover transition-transform duration-700 ease-auralis group-hover:scale-105"
                    />
                    <div class="absolute inset-0 bg-gradient-to-t from-velnora-midnight/95 via-transparent to-velnora-midnight/35" />

                    <div class="absolute left-4 top-4 right-4 flex items-center justify-between gap-2">
                      <span class="bg-velnora-terracotta px-3 py-1 text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-velnora-cream">
                        Oferta do Dia · -5% Pix
                      </span>
                      <span class="velnora-emerald-glass px-2.5 py-1 text-[0.625rem] uppercase tracking-[0.12em] text-velnora-cream">
                        Frete Grátis PAC
                      </span>
                    </div>

                    <div class="absolute inset-x-4 bottom-4 border border-velnora-cream/20 bg-velnora-midnight/90 p-4 backdrop-blur-md">
                      <div class="flex items-end justify-between gap-3">
                        <div class="min-w-0">
                          <span class="text-[0.625rem] uppercase tracking-[0.14em] text-velnora-lavender">
                            {CATEGORY_LABELS[mainPromo.category] || mainPromo.category}
                          </span>
                          <p class="mt-0.5 truncate text-base font-normal uppercase text-velnora-cream">
                            {mainPromo.name}
                          </p>
                        </div>
                        <div class="text-right shrink-0">
                          <span class="block text-xs line-through text-velnora-cream/50">
                            {formatBRL(mainPromo.min_price)}
                          </span>
                          <p class="text-[1.375rem] font-normal leading-none tabular-nums text-velnora-lavender">
                            {formatBRL(pixPrice(mainPromo.min_price, 5))}
                          </p>
                          <span class="text-[0.625rem] uppercase tracking-[0.1em] text-velnora-cream/75">
                            no Pix · ↗
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </a>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            SLIDE 03 · PEÇAS EM DESTAQUE (EDITORIAL DROP 04)
           =================================================================== */}
        {activeSlide === 2 && (
          <div
            key="slide-2"
            class="mt-4 sm:mt-8 lg:mt-10 grid lg:min-h-[460px] grid-cols-1 gap-5 sm:gap-10 lg:grid-cols-12 lg:items-center auralis-enter"
          >
            <div class="lg:col-span-7 space-y-3.5 sm:space-y-6">
              <span class="inline-flex items-center gap-2 border border-velnora-cream/20 bg-velnora-cream/[0.06] px-2.5 py-0.5 sm:px-3 sm:py-1 auralis-counter text-[0.5625rem] sm:text-[0.6875rem] text-velnora-cream">
                <span class="auralis-dot" aria-hidden="true" />
                03 · PEÇAS EM DESTAQUE · DROP 04
              </span>

              <h1 class="space-y-0.5 sm:space-y-1">
                <span class="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span class="auralis-display text-[1.65rem] sm:text-[3.5rem] xl:text-[4.35rem] leading-[1.02] text-velnora-cream">
                    ALFAIATARIA
                  </span>
                  {mainFeatured && (
                    <a
                      href={`/produtos/${mainFeatured.slug}`}
                      aria-label={`Ver ${mainFeatured.name}`}
                      class="hidden sm:inline-flex h-[44px] w-[92px] xl:h-[52px] xl:w-[110px] overflow-hidden border border-velnora-cream/35 shadow-[0_0_0_5px_rgba(216,205,240,0.08)] transition-transform duration-500 hover:scale-105"
                    >
                      <img
                        src={mainFeatured.primary_image || FALLBACK_IMAGE}
                        alt=""
                        class="h-full w-full object-cover"
                      />
                    </a>
                  )}
                </span>

                <span class="inline-flex flex-wrap items-baseline gap-x-2 sm:gap-x-3">
                  <span class="velnora-serif text-[2.1rem] sm:text-[4.4rem] xl:text-[5.25rem] leading-[0.95] text-velnora-lavender">
                    essência botânica
                  </span>
                  <span class="auralis-display text-[1.35rem] sm:text-[2.6rem] text-velnora-cream/55">
                    &amp;
                  </span>
                </span>

                <span class="block pt-0.5 sm:pt-1 auralis-display text-[1.6rem] sm:text-[3.3rem] xl:text-[4.2rem] leading-[1.04] text-velnora-cream">
                  CONTEMPORÂNEA.
                </span>
              </h1>

              <p class="auralis-body max-w-[48ch] text-[0.8125rem] sm:text-[1.0625rem] line-clamp-2 sm:line-clamp-none text-velnora-cream/80">
                Silhuetas de precisão, tecidos nobres de alta gramatura e consultoria de medidas por IA sincronizada ao estoque real de cada peça.
              </p>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 pt-1">
                <a href="#colecao" class="velnora-btn-magnetic sm:min-w-[15rem]">
                  <span>Explorar Coleção</span>
                  <span class="velnora-arrow-chip" aria-hidden="true">↗</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    openChatWithPrompt('Quero ajuda para escolher uma peça da VELNORA no meu tamanho.')
                  }
                  class="velnora-emerald-glass inline-flex items-center justify-center gap-3 px-5 py-2.5 sm:px-6 sm:py-3.5 text-[0.75rem] sm:text-[0.8125rem] uppercase tracking-[0.08em] text-velnora-cream transition-all hover:border-velnora-terracotta-bright hover:bg-velnora-cream/15 cursor-pointer"
                >
                  <span>Consultor de Medidas IA</span>
                  <span class="auralis-dot" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right: Featured Product Spotlight + 2 Mini Cards */}
            <div class="lg:col-span-5">
              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                {mainFeatured && (
                  <a
                    href={`/produtos/${mainFeatured.slug}`}
                    data-velnora-cursor="VER PEÇA ↗"
                    class="group sm:col-span-12 relative block overflow-hidden border border-velnora-cream/20 bg-velnora-midnight shadow-[0_0_0_6px_rgba(216,205,240,0.06),0_24px_56px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-auralis hover:-translate-y-1"
                  >
                    <div class="relative aspect-[16/10] sm:aspect-[4/3.7] w-full overflow-hidden">
                      <img
                        src={mainFeatured.primary_image || FALLBACK_IMAGE}
                        alt={mainFeatured.name}
                        class="h-full w-full object-cover transition-transform duration-700 ease-auralis group-hover:scale-105"
                      />
                      {mainFeatured.secondary_image &&
                        mainFeatured.secondary_image !== mainFeatured.primary_image && (
                          <img
                            src={mainFeatured.secondary_image}
                            alt=""
                            aria-hidden="true"
                            class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                          />
                        )}
                      <div class="absolute inset-0 bg-gradient-to-t from-velnora-midnight/90 via-transparent to-velnora-midnight/30" />

                      <div class="absolute left-3.5 top-3.5 right-3.5 flex items-center justify-between gap-2">
                        <span class="bg-velnora-terracotta px-3 py-1 text-[0.6875rem] font-normal uppercase tracking-[0.12em] text-velnora-cream">
                          Peça Destaque
                        </span>
                        <span class="velnora-emerald-glass px-2.5 py-1 text-[0.625rem] uppercase tracking-[0.12em] text-velnora-cream">
                          {CATEGORY_LABELS[mainFeatured.category] || mainFeatured.category}
                        </span>
                      </div>

                      <div class="absolute inset-x-3.5 bottom-3.5 border border-velnora-cream/20 bg-velnora-midnight/85 p-3.5 backdrop-blur-md">
                        <div class="flex items-end justify-between gap-3">
                          <div class="min-w-0">
                            <p class="truncate text-[0.875rem] font-normal uppercase tracking-[0.04em] text-velnora-cream">
                              {mainFeatured.name}
                            </p>
                            <p class="mt-0.5 font-sans text-[0.75rem] text-velnora-lavender">
                              {formatBRL(pixPrice(mainFeatured.min_price, 5))} no Pix (-5%)
                            </p>
                          </div>
                          <div class="text-right shrink-0">
                            <p class="text-[1.125rem] font-light tabular-nums text-velnora-cream">
                              {formatBRL(mainFeatured.min_price)}
                            </p>
                            <span class="text-[0.625rem] uppercase tracking-[0.12em] text-velnora-cream/70 group-hover:text-velnora-lavender">
                              Abrir ↗
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </a>
                )}

                {sideFeatured.map((item) => (
                  <a
                    key={item.id}
                    href={`/produtos/${item.slug}`}
                    data-velnora-cursor="EXPLORAR ↗"
                    class="hidden sm:flex group sm:col-span-6 items-center gap-3 border border-velnora-cream/20 bg-velnora-cream/[0.06] p-2.5 backdrop-blur-md transition-all duration-300 hover:border-velnora-terracotta-bright hover:bg-velnora-cream/[0.12]"
                  >
                    <div class="h-16 w-14 shrink-0 overflow-hidden bg-velnora-midnight">
                      <img
                        src={item.primary_image || FALLBACK_IMAGE}
                        alt={item.name}
                        loading="lazy"
                        class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                    <div class="min-w-0 flex-1">
                      <span class="block text-[0.5625rem] uppercase tracking-[0.14em] text-velnora-lavender">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      <p class="mt-0.5 truncate text-[0.75rem] font-normal uppercase text-velnora-cream">
                        {item.name}
                      </p>
                      <p class="mt-1 text-[0.8125rem] font-light tabular-nums text-velnora-cream/85">
                        {formatBRL(item.min_price)}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Infinite Kinetic Ticker */}
      <div class="velnora-marquee-wrap relative z-10 overflow-hidden border-t border-velnora-cream/15 bg-velnora-midnight/80 py-2.5">
        <div class="velnora-marquee-track">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              class="inline-flex items-center gap-4 auralis-counter text-[0.6875rem] text-velnora-cream/80"
            >
              <span>{label}</span>
              <span class="h-1.5 w-1.5 bg-velnora-terracotta" aria-hidden="true" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
