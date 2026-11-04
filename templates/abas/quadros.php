<?php
/** @var DrPivo\View\Page $page */
$analysis = $page->analysis;
$result = $analysis->primal;
$f = $page->format;
?>
<p class="nota">Coluna destacada: variável que entra. Linha destacada: variável que sai. Célula com contorno: elemento pivô.</p>
<?= $this->render('partials/quadros-lista', ['result' => $result, 'f' => $f, 'path' => $analysis->path]) ?>

<?php if ($result->alternatives !== []) : $alternative = $result->alternatives[0]; ?>
  <h3>Quadro da solução ótima alternativa</h3>
  <p class="nota">Entra <?= sub($alternative->enteringName) ?>, que tinha coeficiente zero na linha Z do quadro ótimo.</p>
  <?= $this->render('partials/quadro', ['tableau' => $alternative->before, 'form' => $result->form, 'f' => $f]) ?>
  <?= $this->render('partials/quadro', ['tableau' => $alternative->after, 'form' => $result->form, 'f' => $f]) ?>
<?php endif; ?>
