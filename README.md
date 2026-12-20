# BACCHI — E-Commerce Premium + Vendedor Consultivo IA (Demo PoC)

Vitrine **Dark Luxury / Streetwear** construída sobre a arquitetura visual do **Hanzo Design System** (paleta Obsidian Black `#070709` + Scorpion Crimson `#EE0B1F`, tipografia *Inter Display* + *Instrument Serif Italic*, superfícies flutuantes com anéis translúcidos de 8px, grão cinematográfico 4% e microinterações editoriais).

## Arquitetura

- **Front-end (`/frontend`)**: Astro 5 (SSR via `@astrojs/node`), Preact Islands, Nano Stores (`cartStore`, `chatStore`), Tailwind CSS + tokens em `src/styles/design-system.css`.
- **Back-end (`/backend`)**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), Alembic.
- **Banco de Dados & Cache**: PostgreSQL 16 + Redis 7 via `docker-compose.yml` — com fallback local automático para SQLite async (`aiosqlite`) e rate-limit/lock em memória quando Docker/Postgres não estiver ativo.
- **Vendedor Consultivo IA**: LangChain (`langchain-google-genai`) + Gemini Flash com Tool Calling conectado ao estoque real por SKU, tabela de medidas (`size_guide_json`) e simulador de frete.
- **Providers Plug-and-Play**: `PaymentProvider` (`MockPixProvider`) e `ShippingProvider` (`MockShippingProvider`), prontos para substituição por Asaas/Pagar.me e Melhor Envio.

## Setup Rápido

### 1. Infraestrutura (opcional — Docker Postgres + Redis)
```bash
docker compose up -d
```
> Caso não utilize Docker, o backend usa automaticamente `sqlite+aiosqlite:///./bacchi_demo.db` (basta manter a `DATABASE_URL` padrão ou configurá-la no `backend/.env`).

### 2. Back-end (FastAPI)
```bash
cd backend
cp .env.example .env
# Preencha GEMINI_API_KEY no .env
uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload --port 8000
```
Documentação Swagger disponível em `http://localhost:8000/docs`.

### 3. Front-end (Astro 5)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Storefront disponível em `http://localhost:4321`.

## Rotas Principais da Demo
- `/` — Vitrine Editorial BACCHI com filtros interativos, manifesto scroll-reveal, cards inclinados e FAQ.
- `/produtos/[slug]` — Página de Produto (SSR) com seletor de cores/galeria dinâmica, bloqueio visual de tamanhos esgotados e tabela de medidas.
- `/checkout` — Checkout Zero-Fricção com busca real **ViaCEP**, cálculo de frete (PAC/SEDEX + Frete Grátis) e Pix com botão **`[Demo] Simular Pagamento Aprovado`** (baixa atômica real de estoque).
- `/admin` — Mini-painel em tempo real com pedidos confirmados e controle instantâneo de estoque por SKU.
- **Widget Consultor IA** — Chat flutuante em todas as páginas que consulta estoque real e renderiza cards clicáveis de SKU com adição direta ao carrinho.

## Fluxo Git & Marcos
- `v0.1.0-setup`: Monorepo, Docker, `store_config.json` e scaffolds Backend/Frontend.
- `v0.2.0-api`: Banco, Seed, API Core, Providers Simulados e Vendedor IA.
- `v0.3.0-demo`: Storefront Astro + Hanzo DS, Checkout Demo e Mini-Admin integrados ponta a ponta.
