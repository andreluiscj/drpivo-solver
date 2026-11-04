<?php
/** @var DrPivo\View\Page $page */
$example = $page->example;
$form = $page->form;
?>
<header class="modelo-cabecalho">
  <h2><?= e($example->name ?? 'Novo modelo') ?></h2>
  <p class="modelo-chips">
    <span class="chip"><?= $form->type === 'max' ? 'Maximização' : 'Minimização' ?></span>
    <span class="chip"><?= $form->variableCount() ?> variáveis</span>
    <span class="chip"><?= $form->constraintCount() ?> restrições</span>
  </p>
  <?php if ($example !== null) : ?>
    <p><?= e($example->note) ?></p>
    <?php if ($example->observe !== '') : ?>
      <p class="observar"><b>O que observar:</b> <?= e($example->observe) ?></p>
    <?php endif; ?>
  <?php else : ?>
    <p>Preencha os coeficientes, escolha os sinais e clique em Resolver. Também é possível carregar um modelo salvo em JSON.</p>
  <?php endif; ?>
</header>
