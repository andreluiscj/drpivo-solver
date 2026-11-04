<?php
/** @var DrPivo\View\Page $page */
$analysis = $page->analysis;
$f = $page->format;
$problem = $analysis->problem;
$primal = $analysis->primal;
$integer = $analysis->integer;
$rounding = $analysis->rounding;
$names = $problem->variableNameList();
?>
<dl class="resumo">
  <div>
    <dt>Situação</dt>
    <dd><span class="selo <?= status_class($primal->status) ?>"><?= e($primal->status->label()) ?></span>
      <span class="suave"><?= count($primal->iterations) - 1 ?> iteração(ões) do Simplex</span></dd>
  </div>

  <?php if ($primal->isOptimal()) : ?>
    <div>
      <dt>Solução ótima (contínua)</dt>
      <dd><span class="valor">Z* = <?= e($f->num($primal->z)) ?></span>
        <span class="mono"><?= implode('<br>', array_map(static fn (int $j): string => sub($names[$j]) . ' = ' . e($f->num($primal->x[$j])), array_keys($names))) ?></span></dd>
    </div>
    <div>
      <dt>Ótima inteira (Branch and Bound)</dt>
      <dd>
        <?php if ($integer?->best !== null) : ?>
          <span class="valor">Z = <?= e($f->num($integer->best->z)) ?></span>
          <span class="mono"><?= e($f->point($integer->best->x)) ?></span>
          <?php if ($integer->truncated) : ?>
            <span class="suave">A busca parou no limite de <?= $integer->timedOut ? 'tempo' : 'nós' ?>. Esta é a melhor inteira encontrada, sem prova de otimalidade.</span>
          <?php endif; ?>
        <?php elseif ($integer?->truncated) : ?>
          <span class="selo selo-aviso">Não encontrada no limite de busca</span>
        <?php else : ?>
          <span class="selo selo-erro">Sem solução inteira</span>
        <?php endif; ?>
      </dd>
    </div>
    <div>
      <dt>Inteira por arredondamento</dt>
      <dd>
        <span class="mono">Mais próximo: <?= e($f->point($rounding->nearest)) ?>
          <span class="selo <?= $rounding->nearestFeasible ? 'selo-ok' : 'selo-erro' ?>"><?= $rounding->nearestFeasible ? 'viável' : 'inviável' ?></span></span>
        <?php if ($rounding->best !== null) : ?>
          <span class="mono">Melhor piso/teto viável: <?= e($f->point($rounding->best->x)) ?>, Z = <?= e($f->num($rounding->best->z)) ?></span>
        <?php else : ?>
          <span class="suave">Nenhuma combinação de piso e teto é viável.</span>
        <?php endif; ?>
      </dd>
    </div>
    <div>
      <dt>Dual</dt>
      <dd>
        <?php if ($analysis->dual->isOptimal()) : ?>
          <span class="valor">W* = <?= e($f->num($analysis->dual->z)) ?></span>
          <span class="suave"><?= abs($analysis->dual->z - $primal->z) < 1e-6 ? 'Igual a Z*: a dualidade forte se confirma.' : 'Diferente de Z*: confira o modelo.' ?></span>
        <?php else : ?>
          <span class="selo <?= status_class($analysis->dual->status) ?>"><?= e($analysis->dual->status->label()) ?></span>
        <?php endif; ?>
      </dd>
    </div>
  <?php endif; ?>
</dl>

<?php if ($primal->isOptimal()) : ?>
  <?php if ($primal->alternatives !== []) : $alternative = $primal->alternatives[0]; ?>
    <h3>Soluções ótimas múltiplas</h3>
    <p>No quadro ótimo, a variável não básica <b class="mono"><?= sub($alternative->enteringName) ?></b> tem coeficiente zero na linha Z. Ao colocá-la na base, obtém-se outro vértice ótimo com o mesmo Z = <?= e($f->num($primal->z)) ?>:</p>
    <pre class="matematica">X₁* = <?= e($f->point($primal->x)) ?>

X₂* = <?= e($f->point($alternative->x)) ?>


Todas as soluções ótimas:  X = λ·X₁* + (1 − λ)·X₂*,  0 ≤ λ ≤ 1
<?php foreach ($names as $j => $name) : ?>
  <?= e($name) ?> = <?= e($f->num($primal->x[$j])) ?>λ + <?= e($f->num($alternative->x[$j])) ?>(1 − λ)
<?php endforeach; ?></pre>
    <?php foreach (array_slice($primal->alternatives, 1) as $other) : ?>
      <p class="mono">Outro vértice ótimo: <?= e($f->point($other->x)) ?></p>
    <?php endforeach; ?>
  <?php elseif ($primal->rayMultiple) : ?>
    <h3>Soluções ótimas múltiplas</h3>
    <p>Há variável não básica com coeficiente zero e sem razão positiva: existem infinitas soluções ótimas ao longo de uma semirreta.</p>
  <?php else : ?>
    <p class="nota">Nenhuma variável não básica tem coeficiente zero no quadro ótimo: a solução ótima é única.</p>
  <?php endif; ?>
<?php endif; ?>

<h3>Modelo</h3>
<pre class="matematica"><?= e($page->text->model($problem)) ?></pre>

<h3>Forma padrão aumentada (Big M)</h3>
<pre class="matematica"><?= e($page->text->standardForm($problem, $primal)) ?></pre>
<p class="nota">s = folga (≤), e = excesso (≥), a = artificial (≥ e =), penalizada com M, um número maior que qualquer constante do problema.<?= $problem->type->value === 'min' ? ' Como o objetivo é Min, o Simplex maximiza −Z; no final, Z* = −(−Z).' : '' ?></p>

<details class="relatorio">
  <summary>Relatório em texto</summary>
  <pre class="matematica" id="relatorio"><?= e($page->report) ?></pre>
</details>
