<?php
/** @var DrPivo\View\Page $page */
$analysis = $page->analysis;
$problem = $analysis->problem;
$primal = $analysis->primal;
$model = $analysis->dualModel;
$dual = $analysis->dual;
$f = $page->format;
$names = $problem->variableNameList();
?>
<p>Para montar o dual, o primal (<?= e($problem->type->label()) ?>) é escrito na forma canônica, com todas as restrições do tipo <?= e($model->canonicalOperator->symbol()) ?>. Cada restrição canônica gera uma variável dual y ≥ 0 e cada variável primal gera uma restrição dual.</p>

<div class="rolagem">
  <table class="tabela">
    <thead><tr><th>Primal</th><th>Ajuste</th><th>Restrição canônica</th><th>Variável dual</th></tr></thead>
    <tbody>
      <?php foreach ($model->rows as $row) : ?>
        <tr>
          <th scope="row">R<?= $row->sourceRow + 1 ?></th>
          <td class="esquerda"><?= e($row->adjustment->label()) ?></td>
          <td class="esquerda"><?= e($page->text->linear($row->coefficients, $names)) ?> <?= e($model->canonicalOperator->symbol()) ?> <?= e($f->num($row->rhs)) ?></td>
          <th scope="row"><?= sub($row->variableName) ?></th>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>

<h3>Modelo dual</h3>
<pre class="matematica"><?= e($page->text->model($model->problem, 'W')) ?></pre>

<h3>Quadros Simplex do dual</h3>
<?= $this->render('partials/quadros-lista', ['result' => $dual, 'f' => $f, 'path' => null]) ?>

<?php if ($dual->isOptimal()) : ?>
  <h3>Resultado</h3>
  <dl class="resumo">
    <div>
      <dt>Ótimo dual</dt>
      <dd><span class="valor">W* = <?= e($f->num($dual->z)) ?></span>
        <span class="mono"><?= implode('<br>', array_map(static fn (int $j): string => sub($model->problem->variableName($j)) . ' = ' . e($f->num($dual->x[$j])), array_keys($dual->x))) ?></span></dd>
    </div>
    <?php if ($primal->isOptimal()) : ?>
      <div>
        <dt>Comparação</dt>
        <dd><span class="valor">Z* = <?= e($f->num($primal->z)) ?></span>
          <span class="selo <?= abs($primal->z - $dual->z) < 1e-6 ? 'selo-ok' : 'selo-erro' ?>"><?= abs($primal->z - $dual->z) < 1e-6 ? 'Z* = W*: dualidade forte' : 'Z* diferente de W*' ?></span></dd>
      </div>
    <?php endif; ?>
  </dl>

  <h3>Preços-sombra das restrições originais</h3>
  <p class="nota">Quanto Z* varia para cada unidade a mais no lado direito da restrição, enquanto a base ótima não mudar. Para igualdades, y = y′ − y″.</p>
  <div class="rolagem">
    <table class="tabela">
      <thead><tr><th>Restrição</th><th>LD</th><th>Preço-sombra</th></tr></thead>
      <tbody>
        <?php foreach ($problem->a as $i => $row) : ?>
          <tr>
            <th scope="row">R<?= $i + 1 ?> (<?= e($problem->operators[$i]->symbol()) ?>)</th>
            <td><?= e($f->num($problem->b[$i])) ?></td>
            <td><?= e($f->num($analysis->shadowPrices[$i])) ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
<?php else : ?>
  <p><span class="selo <?= status_class($dual->status) ?>"><?= e($dual->status->label()) ?></span> Pela teoria da dualidade, primal ilimitado implica dual inviável, e primal inviável implica dual inviável ou ilimitado.</p>
<?php endif; ?>
