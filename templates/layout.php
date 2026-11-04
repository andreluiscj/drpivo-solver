<?php
/** @var DrPivo\View\Page $page */
use DrPivo\View\Page;

?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dr. Pivô</title>
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/favicon-256.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&display=swap">
<link rel="stylesheet" href="/assets/css/app.css">
<script src="/assets/js/tema.js"></script>
</head>
<body>
<header class="topo">
  <a class="marca" href="/">
    <img src="/assets/img/logo.png" alt="Dr. Pivô" width="707" height="163">
    <span>Simplex tabular, Big M, Branch and Bound e dual</span>
  </a>
  <div class="ferramentas">
    <fieldset class="segmento">
      <legend>Números</legend>
      <label><input type="radio" name="formato" value="decimal" form="modelo" data-reenviar <?= $page->format->fractions ? '' : 'checked' ?>><span>Decimal</span></label>
      <label><input type="radio" name="formato" value="fracao" form="modelo" data-reenviar <?= $page->format->fractions ? 'checked' : '' ?>><span>Fração</span></label>
    </fieldset>
    <button type="submit" form="modelo" name="acao" value="resolver" class="botao secundario so-sem-js">Aplicar formato</button>
    <button type="button" class="botao secundario so-js" id="alternar-tema" aria-label="Alternar entre tema claro e escuro">Tema</button>
  </div>
</header>

<div class="corpo">
<aside class="menu-lateral">
  <?= $this->render('partials/menu', ['page' => $page]) ?>
</aside>
<div class="pagina">
  <?= $this->render('partials/modelo-cabecalho', ['page' => $page]) ?>
  <?php $resolvido = $page->analysis !== null; ?>
  <ol class="etapas" aria-label="Etapas">
    <li <?= $resolvido ? '' : 'aria-current="step"' ?>>Dados do modelo</li>
    <li <?= $resolvido ? 'aria-current="step"' : '' ?>>Resultados</li>
  </ol>

  <?php if ($page->notice !== null) : ?>
    <p class="aviso" role="status"><?= e($page->notice) ?></p>
  <?php endif; ?>

  <?php if (!$resolvido) : ?>
    <section class="editor" aria-label="Modelo">
      <?= $this->render('editor', ['page' => $page]) ?>
    </section>
  <?php else : ?>
    <details class="editor recolhido" aria-label="Modelo" <?= $page->errors !== [] ? 'open' : '' ?>>
      <summary>Dados do modelo <span class="suave">(<?= $page->form->variableCount() ?> variáveis, <?= $page->form->constraintCount() ?> restrições). Clique para editar.</span></summary>
      <?= $this->render('editor', ['page' => $page]) ?>
    </details>

    <main class="resultados" aria-label="Resultados">
      <div class="acoes topo-resultados">
        <button type="button" class="botao secundario so-js" id="copiar-relatorio">Copiar relatório</button>
      </div>
      <nav class="abas" role="tablist" aria-label="Resultados">
        <?php foreach (Page::TABS as $id => $label) : ?>
          <a role="tab" id="tab-<?= e($id) ?>" href="#aba-<?= e($id) ?>" aria-controls="aba-<?= e($id) ?>" aria-selected="<?= $page->tab === $id ? 'true' : 'false' ?>" data-aba="<?= e($id) ?>"><?= e($label) ?></a>
        <?php endforeach; ?>
      </nav>
      <?php foreach (Page::TABS as $id => $label) : ?>
        <section role="tabpanel" id="aba-<?= e($id) ?>" aria-labelledby="tab-<?= e($id) ?>" class="painel" data-painel="<?= e($id) ?>">
          <h2 class="so-sem-js"><?= e($label) ?></h2>
          <?= $this->render('abas/' . $id, ['page' => $page]) ?>
        </section>
      <?php endforeach; ?>
    </main>
  <?php endif; ?>
</div>
</div>

<footer class="rodape">Dr. Pivô v2.0. Pesquisa Operacional, UNIMONTES. André Luis Caldeira Jorge dos Santos e Leonardo Rodrigues Andrade Freitas.</footer>

<script src="/assets/js/tabs.js" defer></script>
<script src="/assets/js/passo-a-passo.js" defer></script>
<script src="/assets/js/grafico.js" defer></script>
<script src="/assets/js/formulario.js" defer></script>
</body>
</html>
