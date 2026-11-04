<?php
/**
 * @var DrPivo\Core\Model\SimplexResult $result
 * @var DrPivo\View\NumberFormat $f
 * @var list<DrPivo\Core\Model\PathPoint>|null $path
 */
$narration = new DrPivo\View\Narration($f);
$total = count($result->iterations);
?>
<div class="quadros" data-passo data-total="<?= $total ?>">
  <?php foreach ($result->iterations as $k => $tableau) : ?>
    <article class="quadro" data-quadro="<?= $k ?>">
      <p class="legenda-quadro"><?= e($narration->caption($result, $k)) ?></p>
      <?= $this->render('partials/quadro', ['tableau' => $tableau, 'form' => $result->form, 'f' => $f]) ?>
      <?php if ($tableau->enteringColumn !== null && $tableau->leavingRow !== null) : ?>
        <div class="operacoes">
          <h4>Operações elementares</h4>
          <pre class="matematica"><?= e($narration->operations($result, $k)) ?></pre>
          <h4>Teste da razão mínima</h4>
          <pre class="matematica"><?= e($narration->ratios($result, $k)) ?></pre>
        </div>
      <?php endif; ?>
      <?php if (isset($path[$k])) : ?>
        <p class="nota">Solução básica deste quadro: <?= e(implode(', ', array_map(
            static fn (int $j): string => $result->form->columns[$j]->name . ' = ' . $f->num($path[$k]->x[$j]),
            array_keys($path[$k]->x),
        ))) ?><?= $path[$k]->feasible ? '' : ' (fora da região viável, por causa de variável artificial na base)' ?>.</p>
      <?php endif; ?>
    </article>
  <?php endforeach; ?>
</div>
