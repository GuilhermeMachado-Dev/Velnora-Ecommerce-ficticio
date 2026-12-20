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
    <div class="relative flex items-center gap-2.5">
      {/* Cart floating pill */}
      <button
        type="button"
        onClick={() => toggleCart()}
        aria-label="Abrir sacola de compras"
        class="hanzo-pill relative flex h-11 items-center gap-2.5 px-4 text-sm font-medium text-white cursor-pointer"
      >
        <svg class="h-[18px] w-[18px] text-white/90" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM176,88a48,48,0,0,1-96,0,8,8,0,0,1,16,0,32,32,0,0,0,64,0,8,8,0,0,1,16,0Z" />
        </svg>
        <span class="hidden sm:inline tracking-tight">Sacola</span>
        <span
          class={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold transition-all ${
            count > 0
              ? 'bg-[#ee0b1f] text-white shadow-[0_0_14px_rgba(238,11,31,0.65)]'
              : 'bg-white/10 text-white/60'
          }`}
        >
          {count}
        </span>
      </button>

      {/* Hanzo Signature 2-Line Round Menu Toggle Button */}
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        class="hanzo-pill flex h-11 w-11 flex-col items-center justify-center gap-[5px] cursor-pointer"
      >
        <span
          class={`block h-[1.8px] w-4 rounded-full bg-white transition-transform duration-300 ${
            menuOpen ? 'translate-y-[3.4px] rotate-45 bg-[#ee0b1f]' : ''
          }`}
        />
        <span
          class={`block h-[1.8px] w-4 rounded-full bg-white transition-transform duration-300 ${
            menuOpen ? '-translate-y-[3.4px] -rotate-45 bg-[#ee0b1f]' : ''
          }`}
        />
      </button>

      {/* Hanzo Floating Glass Menu Panel (320px rounded card) */}
      {menuOpen && (
        <>
          <div
            class="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
          <div class="hanzo-glass absolute right-0 top-14 z-50 w-[310px] rounded-[24px] p-7 animate-[fadeIn_0.2s_ease-out]">
            <div class="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <span class="hanzo-eyebrow text-lg text-white/60">Navegação</span>
              <span class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-white/50">
                <span class="hanzo-status-dot" />
                Live Demo
              </span>
            </div>

            <nav class="flex flex-col gap-1.5">
              {[
                { href: '/#colecao', label: 'Coleção Drop 04', tag: '11 peças' },
                { href: '/#manifesto', label: 'Manifesto Bacchi', tag: '01' },
                { href: '/#diferenciais', label: 'Experiência & IA', tag: '02' },
                { href: '/#faq', label: 'Dúvidas & Trocas', tag: '03' },
                { href: '/checkout', label: 'Checkout Express', tag: 'ViaCEP' },
                { href: '/admin', label: 'Mini-Admin Estoque', tag: 'Live DB' },
              ].map((link) => {
                const isActive = currentPath === link.href;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    class={`group flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-[16px] tracking-tight transition-colors ${
                      isActive
                        ? 'bg-[#ee0b1f] text-white font-medium'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{link.label}</span>
                    <span class="font-mono text-[10px] uppercase tracking-wider text-white/40 group-hover:text-[#ff2438]">
                      {link.tag}
                    </span>
                  </a>
                );
              })}
            </nav>

            <div class="mt-5 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openChat();
                }}
                class="hanzo-btn-primary w-full justify-between !py-3 !text-sm"
              >
                <span>Falar com Consultor IA</span>
                <span class="hanzo-btn-arrow">↗</span>
              </button>
              <p class="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-white/35">
                5% OFF no Pix · Frete Grátis R$ 299+
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
