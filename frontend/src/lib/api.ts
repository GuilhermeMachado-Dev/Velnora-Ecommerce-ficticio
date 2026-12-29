export interface ProductVariant {
  id: string;
  product_id: string;
  sku_code: string;
  color_name: string;
  color_hex: string;
  size: string;
  price: string | number;
  stock_quantity: number;
  weight_grams: number;
  images_json: string[];
}

export interface ProductListItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  material: string;
  featured: boolean;
  is_active: boolean;
  min_price: string | number;
  max_price: string | number;
  total_stock: number;
  primary_image: string;
  secondary_image: string;
  available_colors: { name: string; hex: string }[];
  available_sizes: string[];
  variants: ProductVariant[];
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  material: string;
  size_guide_json: {
    unit?: string;
    fit?: string;
    sizes?: Record<string, Record<string, string>>;
  };
  featured: boolean;
  is_active: boolean;
  created_at: string;
  variants: ProductVariant[];
}

export interface StoreConfig {
  brand_name: string;
  brand_subtitle?: string;
  tagline: string;
  logo_path?: string;
  currency: string;
  rules: {
    pix_discount_percent: number;
    max_installments_no_interest: number;
    free_shipping_threshold: number;
    exchange_policy_days: number;
  };
  ai_seller: {
    assistant_name: string;
    tone: string;
    whatsapp_fallback: string;
  };
}

export interface ShippingOption {
  code: 'PAC' | 'SEDEX' | string;
  label: string;
  carrier: string;
  price: string | number;
  estimated_days_min: number;
  estimated_days_max: number;
  is_free: boolean;
}

export interface ShippingQuote {
  cep: string;
  region: string;
  free_shipping_threshold: string | number;
  remaining_for_free_shipping: string | number;
  options: ShippingOption[];
}

export interface RecommendedSku {
  variant_id: string;
  product_slug: string;
  sku_code: string;
  name: string;
  color: string;
  color_hex: string;
  size: string;
  price: string | number;
  stock_quantity: number;
  weight_grams: number;
  image_url: string;
}

export interface OrderItem {
  id: string;
  variant_id: string;
  sku_code: string;
  product_name: string;
  product_slug: string;
  color_name: string;
  size: string;
  image_url: string;
  quantity: number;
  unit_price: string | number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address_json: {
    cep: string;
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
    state: string;
  };
  shipping_method: string;
  shipping_cost: string | number;
  subtotal: string | number;
  discount: string | number;
  total: string | number;
  payment_method: string;
  payment_payload_json: Record<string, any>;
  status: 'pending' | 'paid' | 'cancelled' | string;
  created_at: string;
  items: OrderItem[];
}

export interface InventoryRow {
  variant_id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  category: string;
  sku_code: string;
  color_name: string;
  color_hex: string;
  size: string;
  price: string | number;
  stock_quantity: number;
  image_url: string;
}

export function getPublicApiUrl(): string {
  const configured = import.meta.env.PUBLIC_API_URL;
  if (configured === '' || configured === 'same-origin') {
    return '';
  }
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return '';
  }
  return 'http://127.0.0.1:8000';
}

export function getServerApiUrl(): string {
  const internal = process.env.INTERNAL_API_URL || import.meta.env.INTERNAL_API_URL;
  if (internal) {
    return internal.replace(/\/$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  const pub = import.meta.env.PUBLIC_API_URL;
  if (pub && pub !== 'same-origin') {
    return pub.replace(/\/$/, '');
  }
  return 'http://127.0.0.1:8000';
}

export function formatBRL(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(num) ? num : 0);
}

export function pixPrice(value: string | number, discountPercent = 5): number {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  return Math.round(num * (1 - discountPercent / 100) * 100) / 100;
}

export const CATEGORY_LABELS: Record<string, string> = {
  todos: 'Toda Coleção',
  jaquetas: 'Jaquetas & Hoodies',
  camisetas: 'Camisetas',
  calcados: 'Calçados',
  acessorios: 'Acessórios',
};

export const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='600' viewBox='0 0 800 600'%3E%3Crect fill='%2317121F' width='800' height='600'/%3E%3Ctext x='50%25' y='50%25' fill='%23A995DC' font-family='sans-serif' font-size='28' font-weight='400' letter-spacing='10' text-anchor='middle'%3EVELNORA%3C/text%3E%3C/svg%3E";
