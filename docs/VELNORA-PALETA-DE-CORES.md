# VELNORA — Design System: Paleta de Cores

Versão 1.0  
Identidade visual da empresa fictícia **VELNORA**.

## 1. Direção visual

A identidade combina tons de **ameixa profunda** e **lavanda** com superfícies neutras peroladas, criando uma estética moderna, sofisticada e tecnológica. O objetivo é permitir alternância entre seções claras e escuras sem perder a unidade visual da marca.

## 2. Paleta principal

| Nome | HEX | Aplicação |
|---|---|---|
| Ameixa profunda | `#30243D` | Logotipo, títulos e identidade principal |
| Lavanda | `#A995DC` | Destaques, elementos gráficos e CTAs sobre fundo escuro |
| Cinza perolado | `#F4F2F6` | Fundo institucional e seções claras |

## 3. Paleta estendida

| Nome | HEX | Aplicação |
|---|---|---|
| Midnight | `#17121F` | Hero, cabeçalho e rodapé escuros |
| Dark Plum | `#231B30` | Cards e superfícies escuras |
| Royal Violet | `#6245A3` | Botões principais em fundos claros e links |
| Soft Violet | `#8066B8` | Interações, ícones e detalhes |
| Light Lavender | `#D8CDF0` | Textos sobre fundos escuros e seções suaves |
| Ice Lavender | `#EDE7F7` | Seções alternativas e fundos de elementos |
| Pure White | `#FFFFFF` | Cards claros e textos sobre fundos escuros |
| Muted Gray | `#746D80` | Textos secundários sobre superfícies claras |
| Obsidian | `#211B29` | Textos principais sobre superfícies claras |

## 4. Aplicação no site

| Área | Fundo | Texto principal | Destaques |
|---|---|---|---|
| Hero e navegação | `#17121F` | `#FFFFFF` | `#A995DC` |
| Apresentação e serviços | `#F4F2F6` | `#30243D` | `#6245A3` |
| Cards claros | `#FFFFFF` | `#211B29` | `#8066B8` |
| Cards escuros | `#231B30` | `#FFFFFF` | `#A995DC` |
| Seção alternativa | `#EDE7F7` | `#30243D` | `#6245A3` |
| Chamada para contato | `#D8CDF0` | `#30243D` | `#30243D` |
| Rodapé | `#17121F` | `#D8CDF0` | `#A995DC` |

### Botões

- **CTA principal em fundo escuro**: fundo lavanda (`#A995DC`) e texto Midnight (`#17121F`).
- **CTA principal em fundo claro**: fundo Royal Violet (`#6245A3`) e texto branco (`#FFFFFF`).
- **CTA na seção de contato**: fundo ameixa profunda (`#30243D`) e texto branco (`#FFFFFF`).
- **Botão secundário**: fundo transparente com borda e texto contrastantes.

### Recomendações

- Utilizar os tons escuros para gerar impacto visual e os fundos claros para favorecer a leitura.
- Reservar a lavanda para direcionar o olhar do visitante e destacar ações relevantes.
- Evitar utilizar roxo em todas as superfícies; a alternância de tons produz uma aparência mais premium.
- Usar gradientes pontualmente, principalmente no hero e em áreas de transição.
- Validar o contraste das combinações de texto, foco e estados interativos antes da publicação. Não utilizar Soft Violet (`#8066B8`) ou Lavanda (`#A995DC`) indiscriminadamente como texto pequeno sobre fundos claros.

## 5. Gradientes recomendados

| Nome | Início | Fim | Ângulo |
|---|---|---|---|
| Midnight Violet | `#17121F` | `#6245A3` | 135° |
| Lavender Glow | `#8066B8` | `#D8CDF0` | 135° |
| Deep Plum | `#17121F` | `#30243D` | 135° |

## 6. Variáveis CSS

```css
:root {
  /* Brand */
  --brand-primary: #30243D;
  --brand-accent: #A995DC;

  /* Extended palette */
  --midnight: #17121F;
  --dark-plum: #231B30;
  --royal-violet: #6245A3;
  --soft-violet: #8066B8;
  --light-lavender: #D8CDF0;
  --ice-lavender: #EDE7F7;

  /* Surfaces */
  --background: #F4F2F6;
  --surface: #FFFFFF;

  /* Typography */
  --text-primary: #211B29;
  --text-secondary: #746D80;

  /* Gradients */
  --gradient-primary: linear-gradient(135deg, #17121F, #6245A3);
  --gradient-soft: linear-gradient(135deg, #8066B8, #D8CDF0);
  --gradient-dark: linear-gradient(135deg, #17121F, #30243D);
}
```

## 7. Exemplos de aplicação

```css
body {
  background: var(--background);
  color: var(--text-primary);
}

.hero {
  background: var(--gradient-dark);
  color: var(--surface);
}

.hero .highlight {
  color: var(--brand-accent);
}

.section-alternate {
  background: var(--ice-lavender);
  color: var(--brand-primary);
}

.card {
  background: var(--surface);
  color: var(--text-primary);
}

.button-primary {
  background: var(--royal-violet);
  color: var(--surface);
}

.hero .button-primary {
  background: var(--brand-accent);
  color: var(--midnight);
}

footer {
  background: var(--midnight);
  color: var(--light-lavender);
}
```

---

## 8. Variações Temáticas (Possibilidades de Direção Visual)

Para testar diferentes atmosferas sem sair da identidade **VELNORA**, abaixo estão **4 variações oficiais** derivadas da mesma família cromática:

### Variação A — Institucional Editorial *(Padrão aplicado no site)*
> Equilíbrio entre impacto escuro no Hero/Consultor IA/Rodapé e leveza perolada no catálogo.

| Papel | HEX | Notas |
|---|---|---|
| Fundo da página | `#F4F2F6` | Cinza perolado |
| Cards do catálogo | `#FFFFFF` | Pure White com borda `#30243D` (12%) |
| Blocos de impacto (Hero, IA, Footer) | `#17121F` → `#30243D` | Gradiente Deep Plum |
| CTA em fundo claro | `#6245A3` (texto `#FFFFFF`) | Royal Violet — alto contraste |
| CTA em fundo escuro | `#A995DC` (texto `#17121F`) | Lavanda — destaque imediato |

---

### Variação B — Midnight Luxury *(Dark-First / Drops Exclusivos)*
> Estética noturna de alta tecnologia e luxo contemporâneo, ideal para lançamentos limitados ou modo escuro.

| Papel | HEX | Notas |
|---|---|---|
| Fundo da página | `#17121F` | Midnight |
| Cards e painéis | `#231B30` | Dark Plum com borda `#D8CDF0` (14%) |
| Texto principal | `#FFFFFF` | Máxima legibilidade |
| Texto secundário | `#D8CDF0` | Light Lavender |
| Acento e CTA principal | `#A995DC` (texto `#17121F`) | Lavanda luminosa |
| Hover / Estados ativos | `#8066B8` | Soft Violet |

---

### Variação C — Soft Lavender Minimal *(Light-First / Editorial Suave)*
> Mais respiração, menos blocos escuros e maior presença de Ice Lavender nas transições de dobra.

| Papel | HEX | Notas |
|---|---|---|
| Fundo da página | `#FFFFFF` | Pure White |
| Faixas alternadas (Dobra 2, Dobra 5) | `#EDE7F7` | Ice Lavender |
| Bloco de destaque (Consultor IA) | `#D8CDF0` | Light Lavender com texto `#30243D` |
| Títulos e identidade | `#30243D` | Ameixa profunda |
| Texto secundário | `#746D80` | Muted Gray |
| CTA principal | `#30243D` → hover `#6245A3` | Sobriedade minimalista |

---

### Variação D — Plum & Silver High-Fashion *(Quase Monocromático)*
> Visual de passarela/galeria onde o roxo entra como joia rara apenas em micro-interações e CTAs críticos.

| Papel | HEX | Notas |
|---|---|---|
| Fundo da página | `#F4F2F6` | Cinza perolado |
| Títulos, bordas fortes e botões | `#211B29` | Obsidian |
| Cards claros | `#FFFFFF` | Pure White |
| Cards escuros / Hero | `#17121F` | Midnight puro (sem gradiente) |
| Único ponto de cor | `#A995DC` / `#6245A3` | Apenas badges de Pix (-5%), dot ao vivo e hover do CTA |

---

**Diretriz central:** a VELNORA deve transmitir sofisticação, confiança e inovação por meio do contraste, da hierarquia cromática e do uso intencional das cores.
