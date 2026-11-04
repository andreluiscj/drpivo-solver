<?php
/**
 * @var DrPivo\Core\Model\Tableau $tableau
 * @var DrPivo\Core\Model\StandardForm $form
 * @var DrPivo\View\NumberFormat $f
 */
$enter = $tableau->enteringColumn;
$leave = $tableau->leavingRow;
$hasRatios = $tableau->ratios !== null;
?>
<div class="rolagem">
  <table class="quadro-tabela">
    <thead>
      <tr>
        <th>Base</th>
        <?php foreach ($form->columns as $j => $column) : ?>
          <th class="<?= $j === $enter ? 'entra' : '' ?>"><?= sub($column->name) ?></th>
        <?php endforeach; ?>
        <th>LD</th>
        <?php if ($hasRatios) : ?><th>Razão</th><?php endif; ?>
      </tr>
    </thead>
    <tbody>
      <tr class="linha-z">
        <th scope="row"><?= e($form->objectiveLabel()) ?></th>
        <?php foreach ($form->columns as $j => $column) : ?>
          <td class="<?= $j === $enter ? 'entra' : '' ?>"><?= e($f->bigM($tableau->zRowBigM[$j], $tableau->zRowConstant[$j])) ?></td>
        <?php endforeach; ?>
        <td><?= e($f->bigM($tableau->zBigM, $tableau->zConstant)) ?></td>
        <?php if ($hasRatios) : ?><td></td><?php endif; ?>
      </tr>
      <?php foreach ($tableau->rows as $i => $row) : ?>
        <tr class="<?= $i === $leave ? 'sai' : '' ?>">
          <th scope="row"><?= sub($form->columns[$tableau->basis[$i]]->name) ?></th>
          <?php foreach ($row as $j => $value) : ?>
            <td class="<?= $i === $leave && $j === $enter ? 'pivo' : ($j === $enter ? 'entra' : '') ?>"><?= e($f->num($value)) ?></td>
          <?php endforeach; ?>
          <td><?= e($f->num($tableau->rhs[$i])) ?></td>
          <?php if ($hasRatios) : ?><td><?= $tableau->ratios[$i] === null ? '—' : e($f->num($tableau->ratios[$i])) ?></td><?php endif; ?>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
