# Ampliação do Templo · ADS Quadra 7

Landing page institucional da ampliação do templo da Assembleia de Deus Quadra 7 (Sobradinho, DF): abertura com a obra em movimento, "Sobre nós", diário cronológico da obra com fotos e vídeos, planejamento, contribuição via Pix e localização.

Site **100% estático**: HTML, CSS e JavaScript puros, sem build, sem framework e **sem nenhuma biblioteca de terceiros**. Hospedagem prevista no Cloudflare Pages.

## Estrutura

```text
index.html            página única (seções: topo, sobre nós, diário, planejamento, esteira, contribua, localização)
404.html              página de erro
_headers              cabeçalhos HTTP de segurança do Cloudflare Pages
css/styles.css        tokens visuais, layout e todo o movimento (keyframes e transições)
js/
  app.js              ponto de entrada: carrega o site.json e monta cada seção
  data-loader.js      busca e valida o assets/data/site.json
  motion.js           revelação ao rolar, cabeçalho reativo, título por palavra
  showcase.js         colagem viva do topo e mosaico diagonal ("esteira")
  timeline-gallery.js diário da obra (ano → mês → cards) e planejamento
  media-lightbox.js   visualizador de fotos e vídeos (abrir/fechar animado)
  contribution-box.js chave Pix com botão de copiar e QR Code
  embed-facade.js     mapa do Google carregado só após clique
assets/
  data/site.json      todo o conteúdo editável (textos, registros da obra, contribuição, endereço, redes)
  fonts/              Inter e Inter Tight (woff2, licença SIL OFL 1.1), auto-hospedadas
  img/obra/AAAA/      fotos da obra em WebP + miniaturas (-thumb) + capas de vídeo (-poster)
  img/planejamento/   perspectivas do projeto
  videos/obra/AAAA/   vídeos da obra em MP4 (H.264)
  img/og-capa.jpg     imagem de compartilhamento (1200×630)
```

## Conteúdo: tudo sai do `site.json`

O HTML traz só a estrutura; o `app.js` lê `assets/data/site.json` e preenche cada seção criando elementos com `createElement` + `textContent` (nunca `innerHTML`). Para mudar textos, endereço, redes ou registros da obra, edita-se apenas esse arquivo.

Cada registro do diário (`updates[]`) tem data, tipo (`image` ou `video`), caminhos do arquivo, da miniatura e da capa, dimensões reais e a legenda com a etapa da obra (ex.: "Demolição", "Primeira laje").

## Como fizemos

### Mídias da obra
- Os arquivos originais (como chegam do celular/WhatsApp) **não** são publicados. Um script local de ingestão lê **a data e a etapa direto do nome de cada arquivo** (aceita `2023.06.14 demolição (1).jpeg`, `25.06.2023 lancamento_pedra_fundamental 3.jpg`, `2024-03-19 at 6.13.54 PM.jpeg` etc.; a hora é descartada) e gera:
  - fotos em **WebP** (lado maior de 1600 px) + miniaturas de 640 px, sem metadados de localização;
  - vídeos recomprimidos com ffmpeg (H.264, até 1280 px, teto de bitrate, `+faststart` para começar a tocar rápido) + capa WebP;
  - os nomes no padrão `AAAA-MM-DD-etapa-n` e o bloco `updates[]` do `site.json`, em ordem cronológica.
- Teto de 20 MiB por arquivo (o limite do Cloudflare Pages é 25 MiB); vídeos maiores iriam para o YouTube via `youtube-nocookie.com`.

### Diário da obra
Agrupa os registros por **ano → mês**, abre no mês mais recente, destaca o primeiro card e pagina de 12 em 12. Cada card mostra a etapa e a data; vídeos ganham o selo ▶.

### Movimento (sem bibliotecas)
Inspirado no ritmo editorial do Studio.Design, feito só com CSS, `IntersectionObserver` e Web Animations API:
- **Título por palavra:** o JS divide o `<h1>` em palavras que entram em diagonal, em cascata (o `aria-label` mantém a frase inteira para leitores de tela).
- **Colagem viva:** 6 fotos sobrepostas em tamanhos desiguais aparecem devagar, flutuam e, a cada ~4 s, uma gira em 3D trocando por outra foto da obra; reagem ao mouse e à rolagem e pausam fora da tela.
- **Revelar ao rolar:** elementos com `data-reveal` sobem e aparecem ao entrar na tela; os cards do diário "assentam" com leve zoom, em cascata por coluna.
- **Cabeçalho reativo:** fica translúcido ao rolar, some ao descer e volta ao subir.
- **Esteira:** banda preta com colunas de miniaturas a 45° que deslizam em sentidos opostos numa transição única de 30 s.
- **Visualizador:** a foto/vídeo abre "voando" da miniatura até o centro (técnica FLIP) e volta para ela ao fechar (botão, Esc ou clique fora); setas/teclado/swipe trocam de item com deslize.
- Com **"reduzir movimento"** ativado no sistema, tudo isso é desligado; sem JavaScript, o conteúdo continua visível.

### Segurança e privacidade
- **CSP rígida** em `_headers`: só scripts, estilos, imagens e fontes do próprio site; sem `unsafe-inline` (nenhum `<script>` ou `style=""` inline). As animações usam CSSOM/Web Animations, que a CSP permite.
- **Zero terceiros no carregamento:** fontes locais, nenhum analytics, nenhum cookie, nenhum formulário.
- **Mapa sob clique:** o iframe do Google Maps só é criado quando o visitante pede.
- **Integridade da contribuição:** chave Pix e QR Code são conferidos por hash SHA-256 contra um manifesto antes de publicar.
- HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e `Permissions-Policy` restritivos.

### Acessibilidade
HTML semântico, link "pular para o conteúdo", foco visível, alvos de toque ≥ 44 px, `width`/`height` em todas as imagens (sem salto de layout), `loading="lazy"` fora da primeira dobra e foco devolvido ao card ao fechar o visualizador.

## Visualização local

```bash
python -m http.server 8080
```

Acesse `http://localhost:8080` no navegador. (Abrir o `index.html` direto do disco não funciona, porque os módulos ES e o `site.json` precisam de um servidor.)
