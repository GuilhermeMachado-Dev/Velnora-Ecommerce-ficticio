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
    <div
      class="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div
        class="fixed inset-0 bg-velnora-forest-dark/45 backdrop-blur-sm transition-opacity"
        onClick={() => closeCart()}
      />

      <aside class="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-velnora-forest/20 bg-velnora-cream text-velnora-forest shadow-2xl overflow-hidden">
        {/* Header */}
        <div class="flex items-center justify-between border-b border-velnora-forest/15 bg-white px-6 py-5">
          <div>
            <p class="auralis-counter text-[0.6875rem] text-velnora-terracotta">SUA SELEÇÃO</p>
            <h2 class="auralis-h2 mt-1 text-[1.5rem] text-velnora-forest">
              Sacola <span class="text-velnora-forest/45">({String(count).padStart(2, '0')})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => closeCart()}
            aria-label="Fechar sacola"
            class="flex h-9 w-9 items-center justify-center border border-velnora-forest/20 bg-velnora-cream text-xs text-velnora-forest transition-colors hover:border-velnora-terracotta hover:text-velnora-terracotta cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Dynamic Free Shipping Progress Bar */}
        <div class="border-b border-velnora-forest/15 bg-velnora-sand/75 px-6 py-4">
          <div class="mb-2 flex items-center justify-between text-xs">
            {unlockedFreeShipping ? (
              <span class="flex items-center gap-2 font-medium text-velnora-forest">
                <span class="auralis-dot" aria-hidden="true" />
                Frete Grátis PAC desbloqueado
              </span>
            ) : (
              <span class="font-light text-velnora-forest/80">
                Faltam <strong class="font-medium text-velnora-forest">{formatBRL(remaining)}</strong> para{' '}
                <span class="text-velnora-terracotta font-medium">Frete Grátis PAC</span>
              </span>
            )}
            <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">{progress}%</span>
          </div>
          <div class="h-[3px] w-full bg-velnora-forest/15">
            <div
              class={`h-full transition-all duration-500 ${
                unlockedFreeShipping ? 'bg-velnora-forest' : 'bg-velnora-terracotta'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p class="mt-2 auralis-counter text-[0.625rem] text-velnora-forest/50">
            MÍNIMO {formatBRL(FREE_SHIPPING_THRESHOLD)} · VELNORA
          </p>
        </div>

        {/* Items */}
        <div class="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div class="flex h-full flex-col items-center justify-center text-center py-10">
              <p class="auralis-h2 text-[1.25rem] text-velnora-forest">Sua sacola está vazia</p>
              <p class="auralis-body mt-2 max-w-[28ch] text-[0.8125rem] text-velnora-forest/70">
                Explore a coleção VELNORA ou peça recomendações personalizadas ao Consultor IA.
              </p>
              <a
                href="/#colecao"
                onClick={() => closeCart()}
                class="auralis-btn-solid mt-6"
              >
                Explorar Coleção
              </a>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.variant_id}
                class="flex gap-3.5 border border-velnora-forest/15 bg-white p-3 transition-colors hover:border-velnora-terracotta/50"
              >
                <a
                  href={`/produtos/${item.product_slug}`}
                  onClick={() => closeCart()}
                  class="h-24 w-20 shrink-0 overflow-hidden border border-velnora-forest/10 bg-velnora-sand"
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
                        class="truncate text-[0.8125rem] font-normal uppercase tracking-[0.04em] text-velnora-forest transition-colors hover:text-velnora-terracotta"
                      >
                        {item.name}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variant_id)}
                        aria-label={`Remover ${item.name}`}
                        class="text-xs text-velnora-forest/45 hover:text-velnora-terracotta transition-colors cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <div class="mt-1 flex items-center gap-2 text-[0.75rem] font-light text-velnora-forest/70">
                      <span
                        class="inline-block h-2.5 w-2.5 border border-velnora-forest/30"
                        style={{ backgroundColor: item.color_hex }}
                      />
                      <span class="truncate">{item.color_name}</span>
                      <span>·</span>
                      <span class="tabular-nums font-medium text-velnora-forest">Tam. {item.size}</span>
                    </div>
                  </div>

                  <div class="mt-3 flex items-center justify-between">
                    <div class="inline-flex items-center border border-velnora-forest/20 bg-velnora-cream">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variant_id, -1)}
                        class="px-2.5 py-1 text-xs text-velnora-forest hover:bg-velnora-sand cursor-pointer"
                        aria-label="Diminuir quantidade"
                      >
                        −
                      </button>
                      <span class="px-2.5 text-xs font-medium tabular-nums text-velnora-forest">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variant_id, 1)}
                        disabled={item.quantity >= item.max_stock}
                        class="px-2.5 py-1 text-xs text-velnora-forest hover:bg-velnora-sand disabled:opacity-30 cursor-pointer"
                        aria-label="Aumentar quantidade"
                      >
                        +
                      </button>
                    </div>
                    <p class="text-[1rem] font-normal tabular-nums text-velnora-forest">
                      {formatBRL(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div class="border-t border-velnora-forest/15 bg-white px-6 py-5 space-y-4">
            <div class="space-y-1.5 text-sm">
              <div class="flex items-center justify-between text-velnora-forest/70 font-light">
                <span>Subtotal</span>
                <span class="tabular-nums font-normal text-velnora-forest">{formatBRL(subtotal)}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-xs font-medium text-velnora-terracotta">
                  No Pix ({PIX_DISCOUNT_PERCENT}% OFF)
                </span>
                <span class="text-[1.375rem] font-normal tabular-nums text-velnora-forest">
                  {formatBRL(subtotalPix)}
                </span>
              </div>
            </div>

            <a
              href="/checkout"
              onClick={() => closeCart()}
              class="auralis-btn-solid w-full justify-between"
            >
              <span>Finalizar Pedido</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
