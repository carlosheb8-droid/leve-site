/* leve · site. Lista de espera e atribuição de origem.
 * A chave abaixo é a chave PUBLICÁVEL do Supabase (a mesma que vai dentro do
 * app). Ela só consegue INSERIR na tabela lista_espera; não lê nada. */
(function () {
  var URL_SUPABASE = 'https://lwwebsjyaymbbfqrwijc.supabase.co';
  var CHAVE_PUBLICA = 'sb_publishable_16FuTJjVHXVV_I_tvKLcSw_zm85gGzY';

  /* ?via=NOME (link de criador) fica guardado 90 dias e vai junto com o e-mail */
  function lerVia() {
    try {
      var q = new URLSearchParams(location.search);
      var via = (q.get('via') || q.get('ref') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
      if (via) {
        localStorage.setItem('leve.via', JSON.stringify({ via: via, em: Date.now() }));
        return via;
      }
      var guardado = JSON.parse(localStorage.getItem('leve.via') || 'null');
      if (guardado && Date.now() - guardado.em < 90 * 24 * 3600 * 1000) return guardado.via;
    } catch (e) { /* sem armazenamento, sem atribuição */ }
    return '';
  }

  function origemDe(form) {
    var base = form.getAttribute('data-origem') || 'site';
    var anuncio = campanhaDoAnuncio();
    if (anuncio) return base + ':c=' + anuncio;
    var via = lerVia();
    return via ? base + ':via=' + via : base;
  }

  async function entrarNaLista(email, plataforma, origem) {
    var resposta = await fetch(URL_SUPABASE + '/rest/v1/lista_espera', {
      method: 'POST',
      headers: {
        apikey: CHAVE_PUBLICA,
        Authorization: 'Bearer ' + CHAVE_PUBLICA,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ email: email, plataforma: plataforma, origem: origem.slice(0, 80), pagina: location.pathname.slice(0, 200) }),
    });
    if (resposta.ok) return 'ok';
    if (resposta.status === 409) return 'repetido';
    return 'erro';
  }

  function ligarFormulario(form) {
    var nota = form.querySelector('.lista-nota');
    var botao = form.querySelector('button[type="submit"]');
    var textoOriginal = nota ? nota.textContent : '';
    var textoBotao = botao ? botao.textContent : '';
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var email = (form.querySelector('input[name="email"]').value || '').trim();
      var plat = form.querySelector('input[name="plataforma"]:checked');
      var plataforma = form.getAttribute('data-plataforma') || (plat ? plat.value : 'ios');
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
        if (nota) nota.textContent = 'Confere o e-mail? Ele parece incompleto.';
        return;
      }
      if (botao) { botao.disabled = true; botao.textContent = 'Enviando'; }
      try {
        var r = await entrarNaLista(email, plataforma, origemDe(form));
        if (r === 'ok') {
          if (nota) nota.textContent = plataforma === 'android' ? 'Anotado. Avisamos quando sair no Android.' : 'Anotado. Avisamos no dia do lançamento.';
          form.querySelector('input[name="email"]').value = '';
        } else if (r === 'repetido') {
          if (nota) nota.textContent = 'Esse e-mail já está na lista. Falta pouco.';
        } else {
          if (nota) nota.textContent = 'Não deu para anotar agora. Escreva para alvorlabs@icloud.com que a gente coloca você na lista.';
        }
      } catch (e) {
        if (nota) nota.textContent = 'Sem conexão agora. Tente de novo em instantes.';
      } finally {
        if (botao) { botao.disabled = false; botao.textContent = textoBotao; }
      }
    });
    if (textoOriginal && nota) nota.setAttribute('data-original', textoOriginal);
  }

  /* LINK DE CAMPANHA DA APP STORE (24/09/2026). Todo botao da loja vira o link
   * de campanha da Apple: com ?via=NOME o `ct` e o nome do parceiro; sem ele, e
   * a pagina ("site-home", "site-blog-esqueci..."). O App Store Connect mostra
   * download, assinatura e receita por campanha (Analise > Campanhas). */
  var PROVEDOR_APPLE = '129308840';
  var APP_ID = '6802487114';

  function slugDaPagina() {
    var p = location.pathname.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');
    return p ? p.replace(/[^a-z0-9]+/gi, '-').toLowerCase() : 'home';
  }

  /* PAGINA DE ANUNCIO PAGO (30/09/2026, /comecar/): o <body data-campanha="meta-teste">
   * manda nela. O `ct` e o ?c=NOME do link do anuncio (minusculo, letras,
   * numeros e hifen, ate 40) ou, sem ele (ou com um nome fora da regra), o
   * padrao da pagina. A origem guardada de outra visita (?via=) nao vale aqui:
   * quem chegou pelo anuncio conta para o anuncio. Paginas sem o atributo
   * seguem como antes. */
  function campanhaDoAnuncio() {
    var padrao = document.body ? (document.body.getAttribute('data-campanha') || '') : '';
    if (!padrao) return '';
    var c = '';
    try { c = (new URLSearchParams(location.search).get('c') || '').trim().toLowerCase(); } catch (e) {}
    return /^[a-z0-9-]{1,40}$/.test(c) ? c : padrao;
  }

  function campanha() {
    var anuncio = campanhaDoAnuncio();
    if (anuncio) return anuncio;
    var via = lerVia().toLowerCase();
    var ct = via || ('site-' + slugDaPagina());
    return ct.replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  }

  /* o clique vai para a contagem anonima: sem identificador que siga a pessoa
   * entre visitas (o id nasce e morre com a pagina), so a campanha e a pagina */
  var idDaVisita = 'site-' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  function contarClique(ct) {
    try {
      fetch(URL_SUPABASE + '/rest/v1/eventos', {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: CHAVE_PUBLICA,
          Authorization: 'Bearer ' + CHAVE_PUBLICA,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ dispositivo: idDaVisita, evento: 'site_loja_clique', detalhe: { ct: ct, pagina: location.pathname.slice(0, 120) }, versao: 'site', plataforma: 'site' }),
      }).catch(function () {});
    } catch (e) { /* contar nunca atrapalha o clique */ }
  }

  function ligarLinksDaLoja() {
    var ct = campanha();
    var destino = 'https://apps.apple.com/app/apple-store/id' + APP_ID + '?pt=' + PROVEDOR_APPLE + '&ct=' + encodeURIComponent(ct) + '&mt=8';
    document.querySelectorAll('a[href*="apps.apple.com"]').forEach(function (a) {
      if (a.getAttribute('href').indexOf('/redeem') !== -1) return;
      a.setAttribute('href', destino);
      a.addEventListener('click', function () { contarClique(ct); });
    });
  }

  document.querySelectorAll('form.lista').forEach(ligarFormulario);
  lerVia();
  ligarLinksDaLoja();
})();
