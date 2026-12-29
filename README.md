# VELNORA — Loja Fictícia & Vendedor Consultivo IA

E-commerce contemporâneo de moda e alfaiataria urbana construído sobre o **VELNORA Design System v1.0** — combinando **Ameixa Profunda (`#30243D`)**, **Midnight (`#17121F`)**, **Royal Violet (`#6245A3`)**, **Lavanda (`#A995DC`)**, **Ice Lavender (`#EDE7F7`)** e **Cinza Perolado (`#F4F2F6`)**, com tipografia **Google Sans Flex + Instrument Serif + Onest** e geometria arquitetônica limpa.

> Documentação completa da identidade visual e variações temáticas em [`docs/VELNORA-PALETA-DE-CORES.md`](docs/VELNORA-PALETA-DE-CORES.md).

---

## Arquitetura

- **Front-end (`/frontend`)**: Astro 5 (SSR via `@astrojs/vercel`), Preact Islands, Nano Stores (`cartStore`, `chatStore`), Tailwind CSS e fontes self-hosted em `frontend/public/fonts/`.
- **Back-end (`/backend`)**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async) e Alembic.
- **Deploy Integrado (`/vercel.json`)**: configurado com **Vercel Services** (front-end Astro + back-end FastAPI no mesmo domínio, com rewrite `/api/*` e service binding interno `INTERNAL_API_URL`).
- **Banco de Dados & Cache**: PostgreSQL 16 + Redis 7 via `docker-compose.yml` — com fallback automático para SQLite async (`aiosqlite`) em desenvolvimento local e `/tmp` na Vercel quando `DATABASE_URL` não estiver definida.
- **Vendedor Consultivo IA**: LangChain (`langchain-google-genai`) + Gemini Flash com *Tool Calling* somente leitura conectado ao estoque real por SKU, tabela oficial de medidas (`size_guide_json`) e simulador de frete, com fallback determinístico local.
- **Providers Plug-and-Play**: `MockPixProvider` e `MockShippingProvider`, prontos para integração com gateways reais (Asaas/Pagar.me e Melhor Envio).

---

## Funcionalidades Principais

- **Vitrine Editorial (`/`)**:
  - **Hero Carrossel Automático Full-Bleed** (Pagamento & Benefícios, Promoções do Dia e Peças em Destaque) com ticker infinito e versão compacta dedicada ao mobile.
  - **Departamentos em Bento Grid Assimétrico** com crossfade de fotos no hover.
  - **Catálogo em 4 Seções Independentes** (*Jaquetas & Hoodies*, *Camisetas*, *Calçados*, *Acessórios & Bolsas*) com filtros de tamanho dinâmicos da API, busca, faixa de preço, swatches de cor interativos e **compra rápida por tamanho em 1 clique**.
  - **Consultor IA Full-Bleed**, **Garantias em faixa Ice Lavender**, **FAQ com chamada de contato Light Lavender** e **Rodapé Midnight** com Lista VIP e marca d'água VELNORA.
- **Página de Produto (`/produtos/[slug]`)**:
  - Galeria interativa com **zoom por clique**, navegação por setas e grade completa de tamanhos por cor (sinalizando tamanhos esgotados sem buracos).
  - **Bottom Sheets deslizantes** (estilo mobile-first) para **Tabela de Medidas** (com destaque automático no tamanho selecionado) e **Detalhes do Produto** (ficha técnica + cuidados por categoria).
  - Seletor de quantidade limitado ao estoque real, simulador de frete inline e barra fixa de compra no mobile.
- **Checkout Express Guiado em 3 Etapas (`/checkout`)**:
  - Fluxo passo a passo (**01 Dados → 02 Entrega & ViaCEP → 03 Pagamento**) com scroll suave entre etapas e resumo expansível no topo no mobile.
  - Autopreenchimento real via **ViaCEP**, desconto automático de **5% no Pix** com QR Code, **simulação interativa de Cartão de Crédito** (cartão visual em tempo real, parcelamento em até 6x sem juros, simulação de aprovação e recusa) e **baixa atômica de estoque** em transação SQL com pedidos prefixo **`VLN-`**.
- **Painel Admin Protegido (`/admin`)**:
  - Login editorial Midnight com sessão assinada **HMAC-SHA256** (`HttpOnly` cookie + Bearer) e proteção contra *brute-force*.
  - **Dashboard Interativa**: peças saindo, clientes, faturamento, simulador de margem de lucro, peça campeã de vendas e ranking por estado (UF).
  - **Pedidos Reais & Estoque Live por SKU** com filtros rápidos (*Todos*, *Estoque baixo ≤ 3*, *Esgotados*).

---

## Segurança Implementada

- **Autenticação Admin (`backend/app/core/security.py`)**: rotas `/api/admin/*` e `GET /api/checkout/{order_id}` protegidas por sessão HMAC-SHA256 com comparação em tempo constante e limite contra *brute-force* (`10 tentativas / 5 min` por IP).
- **Proteção de Pagamento Simulado**: `simulate-payment` controlado por `ALLOW_DEMO_PAYMENT_SIMULATION`.
- **CORS & Headers HTTP**: origens via `CORS_ORIGINS`, headers `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` (produção), `CSP` em `vercel.json` e ocultação automática de `/docs` em produção.
- **Rate Limiting & Memória**: limites por IP em `/api/chat`, `/api/checkout/shipping-quote` e `/api/checkout/orders`, histórico da IA com **LRU + TTL** e validação estrita no checkout.

---

## Setup e Execução Local

### 1. Infraestrutura (opcional — Docker Postgres + Redis)
```bash
docker compose up -d
```
> Sem Docker, o back-end usa automaticamente SQLite async local.

### 2. Back-end (FastAPI na porta 8000)
```powershell
cd backend
copy .env.example .env
# Preencha GEMINI_API_KEY e ajuste ADMIN_USERNAME / ADMIN_PASSWORD / ADMIN_SECRET_KEY se desejar
uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload --port 8000
```

### 3. Front-end (Astro 5 na porta 4321)
```powershell
cd frontend
copy .env.example .env
npm.cmd install
npm.cmd run dev
```

## Endereços Locais
- **Loja:** `http://localhost:4321`
- **Painel Admin:** `http://localhost:4321/admin`
- **Swagger da API (apenas dev):** `http://localhost:8000/docs`

---

## Variáveis de Ambiente em Produção (Vercel)
Consulte `backend/.env.example` e configure no painel da Vercel:
- `APP_ENV=production`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD` (senha forte) e `ADMIN_SECRET_KEY` (64+ caracteres aleatórios)
- `CORS_ORIGINS` (domínio oficial da loja)
- `ALLOW_DEMO_PAYMENT_SIMULATION=true` *(para ambiente demonstrativo; mude para `false` ao ativar gateway real)*
- `DATABASE_URL` (PostgreSQL — ex.: Neon ou Supabase) e `GEMINI_API_KEY`

---

Desenvolvido por **[Senara Soluções](https://senarasolucoes.com.br/)** · [@use.senara](https://www.instagram.com/use.senara/)
