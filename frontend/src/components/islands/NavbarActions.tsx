import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useStore } from '@nanostores/preact';
import { $cartCount, hydrateCart, toggleCart } from '../../stores/cartStore';
import { openChat } from '../../stores/chatStore';

interface Props {
  currentPath?: string;
}

const MENU_LINKS = [
  { href: '/?cat=todos#colecao', label: 'Toda Coleção', cat: 'todos' },
  { href: '/?cat=jaquetas#colecao', label: 'Jaquetas & Hoodies', cat: 'jaquetas' },
  { href: '/?cat=camisetas#colecao', label: 'Camisetas', cat: 'camisetas' },
  { href: '/?cat=calcados#colecao', label: 'Calçados', cat: 'calcados' },
  { href: '/?cat=acessorios#colecao', label: 'Acessórios', cat: 'acessorios' },
];

export default function NavbarActions({ currentPath = '/' }: Props) {
  const count = useStore($cartCount);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    hydrateCart();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Lock background scroll while full-screen mobile menu is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen]);

  const mobileMenuPortal =
    menuOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu mobile da loja"
            class="fixed inset-0 z-[90] flex flex-col justify-between overflow-y-auto bg-velnora-midnight px-6 py-5 text-white md:hidden"
          >
            {/* Top Bar inside Mobile Drawer */}
            <div class="flex items-center justify-between border-b border-velnora-light-lavender/15 pb-4">
              <a
                href="/"
                onClick={() => setMenuOpen(false)}
                class="flex items-center gap-2.5 text-white no-underline"
              >
                <svg class="h-6 w-6 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <path d="M10 18H21.5L30.5 39.5L26 48.5L10 18Z" fill="#F4F2F6" />
                  <path d="M26 48.5L32.5 36.2C36 29.8 41.2 25.4 48.2 24.4L34.2 52L26 48.5Z" fill="#F4F2F6" />
                  <path d="M29.8 34.8C32.2 25.5 40.5 18.2 54 14.5C50.6 20.8 48.2 24.2 46.8 26.2C40.2 26.5 34.4 29.4 29.8 34.8Z" fill="#A995DC" />
                </svg>
                <span class="auralis-wordmark text-[0.9375rem] text-white">VELNORA</span>
              </a>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
                class="flex h-9 w-9 items-center justify-center border border-velnora-light-lavender/25 bg-velnora-dark-plum text-lg font-light text-white transition-colors hover:border-velnora-lavender cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Department Links */}
            <nav aria-label="Departamentos VELNORA" class="my-auto flex flex-col items-center gap-5 py-8">
              <span class="auralis-counter text-[0.6875rem] text-velnora-lavender">
                DEPARTAMENTOS VELNORA
              </span>

              {MENU_LINKS.map((link) => (
                <a
                  key={link.cat}
                  href={link.href}
                  data-nav-category={link.cat}
                  onClick={() => setMenuOpen(false)}
                  class="text-[1.25rem] font-extralight uppercase tracking-[0.16em] text-white transition-colors hover:text-velnora-lavender"
                >
                  {link.label}
                </a>
              ))}

              <div class="my-2 h-px w-24 bg-velnora-light-lavender/20" />

              <div class="flex items-center gap-6 text-[0.8125rem] uppercase tracking-[0.14em] text-velnora-light-lavender">
                <a
                  href="/checkout"
                  onClick={() => setMenuOpen(false)}
                  class={currentPath === '/checkout' ? 'text-white underline decoration-velnora-lavender underline-offset-4' : 'hover:text-white'}
                >
                  Checkout
                </a>
                <a
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  class={currentPath === '/admin' ? 'text-white underline decoration-velnora-lavender underline-offset-4' : 'hover:text-white'}
                >
                  Admin
                </a>
              </div>
            </nav>

            {/* Bottom AI CTA */}
            <div class="border-t border-velnora-light-lavender/15 pt-4">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openChat();
                }}
                class="flex w-full items-center justify-between bg-velnora-lavender px-6 py-3.5 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-velnora-midnight transition-colors active:bg-velnora-light-lavender cursor-pointer"
              >
                <span>Abrir Consultor IA</span>
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div class="relative flex items-center gap-4 md:gap-5">
      {/* Inline Architectural Cart Trigger */}
      <button
        type="button"
        onClick={() => toggleCart()}
        aria-label="Abrir sacola de compras"
        class="flex items-center gap-2 whitespace-nowrap font-display text-[0.875rem] font-normal uppercase tracking-[0.06em] leading-[1.1] text-velnora-plum transition-colors hover:text-velnora-royal cursor-pointer"
      >
        <svg
          class="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="M6 8h12l-1 12H7L6 8z" />
          <path d="M9 8V6a3 3 0 016 0v2" />
        </svg>
        <span class="hidden sm:inline">Sacola</span>
        <span
          class={`inline-flex min-w-[1.45rem] items-center justify-center border px-1.5 py-0.5 text-[0.75rem] tabular-nums leading-none transition-colors ${
            count > 0
              ? 'border-velnora-royal bg-velnora-royal text-white font-normal'
              : 'border-velnora-plum/25 bg-velnora-plum/5 text-velnora-plum font-light'
          }`}
        >
          {String(count).padStart(2, '0')}
        </span>
      </button>

      {/* Mobile 3-Bar Menu Toggle */}
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        class="flex h-8 w-8 flex-col items-center justify-center gap-[5px] cursor-pointer md:hidden"
      >
        <span class="block h-[1.5px] w-5 bg-velnora-plum transition-colors" />
        <span class="block h-[1.5px] w-5 bg-velnora-plum transition-colors" />
        <span class="block h-[1.5px] w-5 bg-velnora-plum transition-colors" />
      </button>

      {mobileMenuPortal}
    </div>
  );
}
