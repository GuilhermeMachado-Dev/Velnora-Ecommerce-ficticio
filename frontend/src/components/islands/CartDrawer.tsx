import { useEffect } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $cartCount,
  $cartItems,
  $cartSubtotal,
  $freeShippingProgress,
  $freeShippingRemaining,
  $isCartOpen,
  FREE_SHIPPING_THRESHOLD,
  PIX_DISCOUNT_PERCENT,
  closeCart,
  hydrateCart,
  removeFromCart,
  updateCartQuantity,
} from '../../stores/cartStore';
import { FALLBACK_IMAGE, formatBRL, pixPrice } from '../../lib/api';

export default function CartDrawer() {
  const isOpen = useStore($isCartOpen);
  const items = useStore($cartItems);
  const count = useStore($cartCount);
  const subtotal = useStore($cartSubtotal);
  const remaining = useStore($freeShippingRemaining);
  const progress = useStore($freeShippingProgress);

  useEffect(() => {
    hydrateCart();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) closeCart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const unlockedFreeShipping = remaining <= 0 && subtotal > 0;
  const subtotalPix = pixPrice(subtotal, PIX_DISCOUNT_PERCENT);

  return (
    <div class="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Sacola de compras">
      <div
        class="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={() => closeCart()}
      />

      <aside class="hanzo-glass relative z-10 m-2 sm:m-3 flex h-[calc(100dvh-16px)] sm:h-[calc(100vh-24px)] w-full max-w-[430px] flex-col rounded-[22px] sm:rounded-[26px] overflow-hidden">
        {/* Header */}
        <div class="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <p class="hanzo-eyebrow text-sm sm:text-base text-[#ff2438]">Sua Seleção</p>
            <h2 class="hanzo-h2 text-xl sm:text-2xl text-white">
              Sacola <span class="text-white/40">({count})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => closeCart()}
            aria-label="Fechar sacola"
            class="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-xs sm:text-sm text-white/80 transition hover:border-[#ee0b1f] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Dynamic Free Shipping Progress Bar */}
        <div class="border-b border-white/10 bg-black/35 px-6 py-4">
          <div class="mb-2 flex items-center justify-between text-xs">
            {unlockedFreeShipping ? (
              <span class="flex items-center gap-2 font-medium text-emerald-400">
                <span class="hanzo-status-dot" />
                Frete Grátis PAC desbloqueado!
              </span>
            ) : (
              <span class="text-white/75">
                Faltam <strong class="text-white">{formatBRL(remaining)}</strong> para{' '}
                <span class="text-[#ff2438] font-medium">Frete Grátis PAC</span>
              </span>
            )}
            <span class="font-mono text-[11px] text-white/45">{progress}%</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              class={`h-full rounded-full transition-all duration-500 ${
                unlockedFreeShipping
                  ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]'
                  : 'bg-gradient-to-r from-[#8f0815] via-[#ee0b1f] to-[#ff3b4c]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p class="mt-1.5 font-mono text-[10px] text-white/35">
            Regra ativa em store_config.json · mínimo {formatBRL(FREE_SHIPPING_THRESHOLD)}
          </p>
        </div>

        {/* Items */}
        <div class="flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-6 sm:py-4 space-y-2.5 sm:space-y-3.5">
          {items.length === 0 ? (
            <div class="flex h-full flex-col items-center justify-center text-center py-10">
              <img
                src="/images/bacchi-scorpion.png"
                alt="BACCHI"
                class="h-10 w-10 sm:h-14 sm:w-14 object-contain opacity-45 mb-3.5"
              />
              <p class="hanzo-h2 text-lg sm:text-xl text-white">Sua sacola está vazia</p>
              <p class="mt-1.5 max-w-[26ch] text-xs sm:text-sm text-white/50">
                Explore o Drop 04 ou peça recomendações personalizadas ao Consultor IA.
              </p>
              <a
                href="/#colecao"
                onClick={() => closeCart()}
                class="hanzo-btn-secondary mt-5 sm:mt-6 !text-xs sm:!text-sm !py-2 sm:!py-2.5 !px-4 sm:!px-5"
              >
                Explorar Coleção
              </a>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.variant_id}
                class="flex gap-3 sm:gap-4 rounded-xl sm:rounded-2xl border border-white/10 bg-[#121217]/90 p-2.5 sm:p-3.5 transition hover:border-white/20"
              >
                <a
                  href={`/produtos/${item.product_slug}`}
                  onClick={() => closeCart()}
                  class="h-[72px] w-[60px] sm:h-24 sm:w-20 shrink-0 overflow-hidden rounded-lg sm:rounded-xl bg-black/50 border border-white/10"
                >
                  <img
                    src={item.image_url || FALLBACK_IMAGE}
                    alt={item.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                    }}
                    class="h-full w-full object-cover"
                  />
                </a>
                <div class="flex flex-1 flex-col justify-between min-w-0">
                  <div>
                    <div class="flex items-start justify-between gap-2">
                      <a
                        href={`/produtos/${item.product_slug}`}
                        onClick={() => closeCart()}
                        class="truncate text-xs sm:text-sm font-medium text-white hover:text-[#ff2438] transition-colors"
                      >
                        {item.name}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variant_id)}
                        aria-label={`Remover ${item.name}`}
                        class="text-xs text-white/40 hover:text-[#ff2438] transition cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <div class="mt-1 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-white/55">
                      <span
                        class="inline-block h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full border border-white/30"
                        style={{ backgroundColor: item.color_hex }}
                      />
                      <span class="truncate">{item.color_name}</span>
                      <span>·</span>
                      <span class="font-mono text-white/80">Tam. {item.size}</span>
                    </div>
                  </div>

                  <div class="mt-2 sm:mt-3 flex items-center justify-between">
                    <div class="inline-flex items-center rounded-full border border-white/15 bg-black/40">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variant_id, -1)}
                        class="px-2.5 py-1 text-xs text-white/80 hover:text-white cursor-pointer"
                        aria-label="Diminuir quantidade"
                      >
                        −
                      </button>
                      <span class="px-2 font-mono text-xs text-white">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variant_id, 1)}
                        disabled={item.quantity >= item.max_stock}
                        class="px-2.5 py-1 text-xs text-white/80 hover:text-white disabled:opacity-30 cursor-pointer"
                        aria-label="Aumentar quantidade"
                      >
                        +
                      </button>
                    </div>
                    <div class="text-right">
                      <p class="hanzo-numeral text-base sm:text-lg text-white">
                        {formatBRL(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div class="border-t border-white/10 bg-black/50 px-4 py-4 sm:px-6 sm:py-5 space-y-3.5 sm:space-y-4">
            <div class="space-y-1.5 text-xs sm:text-sm">
              <div class="flex items-center justify-between text-white/65">
                <span>Subtotal</span>
                <span class="font-mono text-white">{formatBRL(subtotal)}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-xs text-emerald-400">No Pix ({PIX_DISCOUNT_PERCENT}% OFF)</span>
                <span class="hanzo-numeral text-xl sm:text-2xl text-white">{formatBRL(subtotalPix)}</span>
              </div>
            </div>

            <a
              href="/checkout"
              onClick={() => closeCart()}
              class="hanzo-btn-primary w-full justify-between"
            >
              <span>Finalizar Pedido</span>
              <span class="hanzo-btn-arrow text-xs sm:text-sm">↗</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
