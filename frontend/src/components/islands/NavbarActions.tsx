import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $cartCount, hydrateCart, toggleCart } from '../../stores/cartStore';
import { openChat } from '../../stores/chatStore';

interface Props {
  currentPath?: string;
}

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

  return (
    <div class="relative flex items-center gap-4 md:gap-5">
      {/* Inline Architectural Cart Trigger */}
      <button
        type="button"
        onClick={() => toggleCart()}
        aria-label="Abrir sacola de compras"
        class="flex items-center gap-2 whitespace-nowrap font-display text-[0.875rem] font-normal uppercase tracking-[0.06em] leading-[1.1] text-velnora-forest transition-colors hover:text-velnora-terracotta cursor-pointer"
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
              ? 'border-velnora-terracotta bg-velnora-terracotta text-velnora-cream font-normal'
              : 'border-velnora-forest/25 bg-velnora-forest/5 text-velnora-forest font-light'
          }`}
        >
          {String(count).padStart(2, '0')}
        </span>
      </button>

      {/* Mobile 2-Bar Menu Toggle */}
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        class="relative z-[70] flex size-[1.75rem] flex-col items-center justify-center gap-[0.375rem] cursor-pointer md:hidden"
      >
        <span
          class={`block h-px w-[1.25rem] transition-transform duration-500 ease-auralis ${
            menuOpen ? 'translate-y-[3.5px] rotate-45 bg-velnora-cream' : 'bg-velnora-forest'
          }`}
        />
        <span
          class={`block h-px w-[1.25rem] transition-transform duration-500 ease-auralis ${
            menuOpen ? '-translate-y-[3.5px] -rotate-45 bg-velnora-cream' : 'bg-velnora-forest'
          }`}
        />
      </button>

      {/* Deep Forest Full-Screen Mobile Store Menu */}
      {menuOpen && (
        <nav
          aria-label="Menu mobile da loja"
          class="fixed inset-0 z-[65] flex flex-col items-center justify-center gap-6 bg-velnora-forest font-display text-velnora-cream md:hidden"
        >
          <span class="auralis-counter text-[0.6875rem] text-velnora-terracotta mb-2">
            DEPARTAMENTOS VELNORA
          </span>
          {[
            { href: '/?cat=todos#colecao', label: 'Toda Coleção', cat: 'todos' },
            { href: '/?cat=jaquetas#colecao', label: 'Jaquetas & Hoodies', cat: 'jaquetas' },
            { href: '/?cat=camisetas#colecao', label: 'Camisetas', cat: 'camisetas' },
            { href: '/?cat=calcados#colecao', label: 'Calçados', cat: 'calcados' },
            { href: '/?cat=acessorios#colecao', label: 'Acessórios', cat: 'acessorios' },
          ].map((link) => (
            <a
              key={link.cat}
              href={link.href}
              data-nav-category={link.cat}
              onClick={() => setMenuOpen(false)}
              class="text-[1.375rem] font-extralight uppercase tracking-[0.18em] text-velnora-cream transition-opacity hover:opacity-70"
            >
              {link.label}
            </a>
          ))}

          <div class="my-2 h-px w-24 bg-velnora-cream/20" />

          <div class="flex items-center gap-6 text-[0.875rem] uppercase tracking-[0.14em] text-velnora-cream/80">
            <a href="/checkout" onClick={() => setMenuOpen(false)}>
              Checkout
            </a>
            <a
              href="/admin"
              onClick={() => setMenuOpen(false)}
              class={currentPath === '/admin' ? 'text-velnora-cream underline underline-offset-4' : ''}
            >
              Admin
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              openChat();
            }}
            class="mt-3 flex items-center gap-2.5 border border-velnora-terracotta bg-velnora-terracotta px-7 py-3 text-[0.875rem] font-normal uppercase tracking-[0.14em] text-velnora-cream"
          >
            <span>Consultor IA</span>
          </button>
        </nav>
      )}
    </div>
  );
}
