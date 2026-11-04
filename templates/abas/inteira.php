<?php
/** @var DrPivo\View\Page $page */
use DrPivo\Core\Model\NodeOutcome;

$analysis = $page->analysis;
$primal = $analysis->primal;
$problem = $analysis->problem;
$f = $page->format;

if (!$primal->isOptimal()) : ?>
  <p>A solução inteira depende de o problema relaxado ter ótimo. Este modelo está <?= $primal->status === DrPivo\Core\Model\Status::Infeasible ? 'inviável' : 'ilimitado' ?>.</p>
<?php return; endif;

$integer = $analysis->integer;
$rounding = $analysis->rounding;
$names = $problem->variableNameList();
$narration = new DrPivo\View\Narration($f);
?>
<dl class="resumo">
  <div>
    <dt>PL contínuo</dt>
    <dd><span class="valor">Z = <?= e($f->num($primal->z)) ?></span><span class="mono"><?= e($f->point($primal->x)) ?></span></dd>
  </div>
  <div>
    <dt>Ótimo inteiro (Branch and Bound)</dt>
    <dd>
      <?php if ($integer->best !== null) : ?>
        <span class="valor">Z = <?= e($f->num($integer->best->z)) ?></span><span class="mono"><?= e($f->point($integer->best->x)) ?></span>
      <?php else : ?>
        <span class="selo <?= $integer->truncated ? 'selo-aviso' : 'selo-erro' ?>"><?= $integer->truncated ? 'Não encontrada no limite de busca' : 'Sem solução inteira viável' ?></span>
      <?php endif; ?>
    </dd>
  </div>
  <div>
    <dt>Arredondamento simples</dt>
    <dd>
      <span class="valor"><?= e($f->point($rounding->nearest)) ?></span>
      <span class="selo <?= $rounding->nearestFeasible ? 'selo-ok' : 'selo-erro' ?>"><?= $rounding->nearestFeasible ? 'viável, Z = ' . e($f->num($rounding->nearestZ)) : 'inviável' ?></span>
    </dd>
  </div>
</dl>

<?php if ($integer->best !== null) : $gap = abs($primal->z - $integer->best->z); ?>
  <p class="nota">Diferença entre o ótimo contínuo e o inteiro: <?= e($f->num($gap)) ?><?= abs($primal->z) > 1e-9 ? ' (' . e($f->num($gap / abs($primal->z) * 100)) . '%)' : '' ?>.<?= $rounding->best !== null && abs($rounding->best->z - $integer->best->z) > 1e-7 ? ' O melhor arredondamento viável é pior que o ótimo inteiro, o que mostra por que arredondar não basta.' : '' ?></p>
<?php endif; ?>

<h3>Arredondamento: todas as combinações de piso e teto</h3>
<div class="rolagem">
  <table class="tabela">
    <thead><tr><?php foreach ($names as $name) : ?><th><?= sub($name) ?></th><?php endforeach; ?><th>Viável?</th><th>Z</th></tr></thead>
    <tbody>
      <?php foreach ($rounding->combinations as $combination) : ?>
        <tr>
          <?php foreach ($combination->x as $value) : ?><td><?= $value ?></td><?php endforeach; ?>
          <td><?= $combination->feasible ? 'sim' : 'não' ?></td>
          <td><?= $combination->feasible ? e($f->num($combination->z)) : '—' ?></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
<p><?= $rounding->best !== null ? 'Melhor arredondamento viável: <b class="mono">' . e($f->point($rounding->best->x)) . '</b>, Z = ' . e($f->num($rounding->best->z)) . '.' : 'Nenhuma combinação de piso e teto é viável.' ?></p>

<h3>Árvore do Branch and Bound</h3>
<p class="nota">
  Cada nó resolve um PL com o Simplex. Uma variável fracionária x gera dois ramos, x ≤ ⌊x⌋ e x ≥ ⌈x⌉. Nós inviáveis ou que não superam a melhor inteira são podados.
  <?php if ($integer->truncated) : ?><?= $integer->timedOut ? 'Busca interrompida no limite de 2 segundos' : 'Busca interrompida no limite de nós' ?>: a melhor inteira encontrada pode não ser ótima.<?php endif; ?>
  <?php if ($integer->gcdCut !== null) : ?>O teste do MDC mostrou, sem ramificar, que não há solução inteira: R<?= $integer->gcdCut->row + 1 ?> é uma igualdade com coeficientes inteiros cujo MDC (<?= $integer->gcdCut->gcd ?>) não divide o lado direito (<?= e($f->num($integer->gcdCut->rhs)) ?>).<?php endif; ?>
</p>
<ul class="arvore">
  <?php foreach ($integer->nodes as $node) :
      $isBest = $integer->best !== null && $integer->best->nodeId === $node->id;
      $kind = $isBest ? 'melhor' : match ($node->outcome) {
          NodeOutcome::Integer => 'inteiro',
          NodeOutcome::Branched => 'ramo',
          default => 'poda',
      };
      ?>
    <li class="no no-<?= $kind ?>" style="margin-left: <?= min($node->depth, 8) * 18 ?>px">
      <span class="no-id">Nó <?= $node->id ?><?= $node->parent !== null ? ' ← ' . $node->parent : '' ?></span>
      <b><?= e($narration->nodeLabel($node, $problem)) ?></b><br>
      <?php if ($node->lpStatus === DrPivo\Core\Model\Status::Optimal) : ?><span class="mono"><?= e($f->point($node->x)) ?>, Z = <?= e($f->num($node->z)) ?></span> · <?php endif; ?>
      <?= e($narration->nodeResult($node, $problem)) ?><?= $isBest ? ' (ótimo inteiro)' : '' ?>
    </li>
  <?php endforeach; ?>
</ul>
