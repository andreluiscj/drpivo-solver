<?php
/** @var DrPivo\View\Page $page */
$analysis = $page->analysis;
$problem = $analysis->problem;
$primal = $analysis->primal;
$f = $page->format;

if ($problem->variableCount() !== 2) : ?>
  <p>O gráfico mostra a região viável no plano, por isso exige exatamente duas variáveis de decisão. Este modelo tem <?= $problem->variableCount() ?>. Com três ou mais variáveis a região viável vive em um espaço de dimensão maior e não cabe numa figura plana.</p>
  <p>Os quadros Simplex, a solução inteira e o dual continuam disponíveis para qualquer número de variáveis.</p>
<?php return; endif;

$chart = (new DrPivo\View\SvgChart())->build($analysis, $f);
$names = ['x₁', 'x₂'];
$layers = [
    'regiao' => 'Região viável',
    'restricoes' => 'Restrições',
    'niveis' => 'Curvas de nível',
    'vertices' => 'Vértices',
    'inteiros' => 'Pontos inteiros',
    'caminho' => 'Caminho do Simplex',
    'arredondamento' => 'Arredondamento',
];
?>
<div class="barra-grafico so-js" role="group" aria-label="Camadas e zoom do gráfico">
  <?php foreach ($layers as $id => $label) : ?>
    <label><input type="checkbox" data-camada-controle="<?= e($id) ?>" checked> <?= e($label) ?></label>
  <?php endforeach; ?>
  <span class="zoom">
    <button type="button" class="botao secundario pequeno" data-zoom="mais" aria-label="Aproximar">+</button>
    <button type="button" class="botao secundario pequeno" data-zoom="menos" aria-label="Afastar">−</button>
    <button type="button" class="botao secundario pequeno" data-zoom="reiniciar">Reiniciar</button>
  </span>
</div>

<div class="area-grafico" data-grafico><?= $chart->svg ?></div>

<ul class="legenda">
  <?php foreach ($problem->a as $i => $row) : ?>
    <li><i class="amostra restricao-<?= $i % 8 + 1 ?>"></i>R<?= $i + 1 ?>: <?= e($page->text->linear($row, $names)) ?> <?= e($problem->operators[$i]->symbol()) ?> <?= e($f->num($problem->b[$i])) ?></li>
  <?php endforeach; ?>
  <li><i class="amostra regiao"></i>Região viável</li>
  <?php if ($chart->regionIsSegment) : ?><li><i class="amostra relaxada"></i>Área só com as desigualdades (sem a igualdade)</li><?php endif; ?>
  <li><i class="amostra nivel"></i>Curvas de nível (Z constante)</li>
  <li><i class="amostra otimo"></i>Curva ótima e ótimo</li>
  <li><i class="amostra inteiro"></i>Pontos inteiros viáveis e ótimo inteiro</li>
  <li><i class="amostra caminho"></i>Caminho do Simplex (número do quadro)</li>
</ul>

<?php
$path = $analysis->path;
if (count($path) > 1) : ?>
  <h3>Caminho do Simplex</h3>
  <p>Cada quadro corresponde a uma solução básica, que é um ponto do gráfico. Os círculos numerados mostram o caminho do quadro 0 ao quadro final.<?= array_filter($path, static fn ($p): bool => !$p->feasible) !== [] ? ' Os pontos fora da região viável aparecem enquanto há variável artificial na base (método do Big M).' : '' ?></p>
  <div class="rolagem">
    <table class="tabela">
      <thead><tr><th>Quadro</th><th>x₁</th><th>x₂</th><th>Z</th><th>Viável no problema original?</th></tr></thead>
      <tbody>
        <?php foreach ($path as $point) : ?>
          <tr>
            <th scope="row"><?= $point->tableauIndex ?></th>
            <td><?= e($f->num($point->x[0])) ?></td>
            <td><?= e($f->num($point->x[1])) ?></td>
            <td><?= e($f->num($problem->objectiveValue($point->x))) ?></td>
            <td><?= $point->feasible ? 'sim' : 'não' ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
<?php endif; ?>

<?php if ($primal->isOptimal()) : ?>
  <h3>Leitura gráfica</h3>
  <p>A curva de nível tracejada, <?= e($page->text->linear($problem->c, $names)) ?> = <?= e($f->num($primal->z)) ?>, é a última que ainda toca a região viável quando deslocada no sentido da seta. Ela toca <?= $primal->alternatives !== [] ? 'um segmento inteiro da fronteira, por isso há infinitas soluções ótimas' : 'o vértice ' . e($f->point($primal->x)) ?>.<?= $chart->regionIsSegment ? ' Como há uma restrição de igualdade, a região viável é um segmento de reta.' : '' ?></p>
  <h3>Vértices da região viável</h3>
  <div class="rolagem">
    <table class="tabela">
      <thead><tr><th>Vértice</th><th>x₁</th><th>x₂</th><th>Z</th></tr></thead>
      <tbody>
        <?php foreach ($chart->vertices as $i => $vertex) : $z = $problem->objectiveValue($vertex); ?>
          <tr class="<?= abs($z - $primal->z) < 1e-7 ? 'destaque' : '' ?>">
            <th scope="row">V<?= $i + 1 ?><?= abs($z - $primal->z) < 1e-7 ? ' (ótimo)' : '' ?></th>
            <td><?= e($f->num($vertex[0])) ?></td>
            <td><?= e($f->num($vertex[1])) ?></td>
            <td><?= e($f->num($z)) ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
  <?php if (count($chart->integerTies) > 1) : ?>
    <p><b>Soluções inteiras ótimas múltiplas:</b> <?= e(implode(', ', array_map(static fn (array $t): string => $f->point($t), $chart->integerTies))) ?> têm o mesmo Z = <?= e($f->num($analysis->integer->best->z)) ?>.</p>
  <?php endif; ?>
<?php elseif ($primal->status === DrPivo\Core\Model\Status::Infeasible) : ?>
  <p>Nenhum ponto satisfaz todas as restrições ao mesmo tempo, por isso a região viável está vazia.</p>
<?php elseif ($primal->status === DrPivo\Core\Model\Status::Unbounded) : ?>
  <p>A região viável é ilimitada no sentido de melhoria de Z: a curva de nível pode ser deslocada indefinidamente.</p>
<?php endif; ?>
