import { atom, computed } from 'nanostores';

export interface CartItem {
  variant_id: string;
  product_slug: string;
  sku_code: string;
  name: string;
  color_name: string;
  color_hex: string;
  size: string;
  price: number;
  quantity: number;
  max_stock: number;
  weight_grams: number;
  image_url: string;
}

const STORAGE_KEY = 'bacchi_cart_v1';
export const FREE_SHIPPING_THRESHOLD = 299.0;
export const PIX_DISCOUNT_PERCENT = 5;

function loadInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const $cartItems = atom<CartItem[]>([]);
export const $isCartOpen = atom<boolean>(false);
export const $cartHydrated = atom<boolean>(false);

export function hydrateCart(): void {
  if (typeof window === 'undefined' || $cartHydrated.get()) return;
  $cartItems.set(loadInitialCart());
  $cartHydrated.set(true);
}

function persist(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export const $cartCount = computed($cartItems, (items) =>
  items.reduce((acc, item) => acc + item.quantity, 0)
);

export const $cartSubtotal = computed($cartItems, (items) =>
  Math.round(items.reduce((acc, item) => acc + item.price * item.quantity, 0) * 100) / 100
);

export const $cartWeightGrams = computed($cartItems, (items) =>
  items.reduce((acc, item) => acc + (item.weight_grams || 450) * item.quantity, 0)
);

export const $freeShippingRemaining = computed($cartSubtotal, (subtotal) =>
  Math.max(0, Math.round((FREE_SHIPPING_THRESHOLD - subtotal) * 100) / 100)
);

export const $freeShippingProgress = computed($cartSubtotal, (subtotal) =>
  Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100))
);

export function addToCart(item: Omit<CartItem, 'quantity'>, qty = 1, openDrawer = true): void {
  hydrateCart();
  const current = $cartItems.get();
  const existing = current.find((i) => i.variant_id === item.variant_id);
  let next: CartItem[];

  if (existing) {
    const capped = Math.min(existing.max_stock || 99, existing.quantity + qty);
    next = current.map((i) =>
      i.variant_id === item.variant_id ? { ...i, quantity: capped } : i
    );
  } else {
    next = [
      ...current,
      {
        ...item,
        quantity: Math.min(item.max_stock || 99, Math.max(1, qty)),
      },
    ];
  }

  $cartItems.set(next);
  persist(next);
  if (openDrawer) {
    $isCartOpen.set(true);
  }
}

export function updateCartQuantity(variantId: string, delta: number): void {
  hydrateCart();
  const next = $cartItems
    .get()
    .map((item) => {
      if (item.variant_id !== variantId) return item;
      const updated = Math.min(item.max_stock || 99, item.quantity + delta);
      return { ...item, quantity: updated };
    })
    .filter((item) => item.quantity > 0);
  $cartItems.set(next);
  persist(next);
}

export function removeFromCart(variantId: string): void {
  hydrateCart();
  const next = $cartItems.get().filter((item) => item.variant_id !== variantId);
  $cartItems.set(next);
  persist(next);
}

export function clearCart(): void {
  $cartItems.set([]);
  persist([]);
}

export function openCart(): void {
  hydrateCart();
  $isCartOpen.set(true);
}

export function closeCart(): void {
  $isCartOpen.set(false);
}

export function toggleCart(): void {
  hydrateCart();
  $isCartOpen.set(!$isCartOpen.get());
}
