<?php
/** @var DrPivo\View\Page $page */
use DrPivo\Input\ModelForm;

$form = $page->form;
$n = $form->variableCount();
$m = $form->constraintCount();
$names = array_map(static fn (int $j): string => 'x' . ($j + 1), range(0, $n - 1));
$operators = ['<=' => '≤', '>=' => '≥', '=' => '='];
?>
<h2>Dados do modelo</h2>

<form method="post" action="/" id="modelo" novalidate>
  <input type="hidden" name="_csrf" value="<?= e($page->csrf) ?>">
  <input type="hidden" name="aba" id="campo-aba" value="<?= e($page->tab) ?>">

  <div class="linha-campos">
    <fieldset class="segmento">
      <legend>Objetivo</legend>
      <label><input type="radio" name="type" value="max" <?= $form->type === 'max' ? 'checked' : '' ?>><span>Max</span></label>
      <label><input type="radio" name="type" value="min" <?= $form->type === 'min' ? 'checked' : '' ?>><span>Min</span></label>
    </fieldset>
    <label class="campo">Variáveis
      <select name="n" data-redimensionar>
        <?php foreach (range(ModelForm::MIN_VARIABLES, ModelForm::MAX_VARIABLES) as $count) : ?>
          <option <?= $count === $n ? 'selected' : '' ?>><?= $count ?></option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="campo">Restrições
      <select name="m" data-redimensionar>
        <?php foreach (range(ModelForm::MIN_CONSTRAINTS, ModelForm::MAX_CONSTRAINTS) as $count) : ?>
          <option <?= $count === $m ? 'selected' : '' ?>><?= $count ?></option>
        <?php endforeach; ?>
      </select>
    </label>
    <button type="submit" name="acao" value="redimensionar" class="botao secundario so-sem-js" id="botao-redimensionar">Atualizar tabela</button>
  </div>

  <fieldset class="expressao">
    <legend><?= $form->type === 'max' ? 'Maximizar' : 'Minimizar' ?> Z</legend>
    <div class="termos">
      <?php for ($j = 0; $j < $n; $j++) : $err = $page->error("c.$j"); ?>
        <label class="termo">
          <span class="termo-nome"><?= $j > 0 ? '+ ' : '' ?><?= sub($names[$j]) ?></span>
          <input type="text" inputmode="decimal" autocomplete="off" name="c[<?= $j ?>]" value="<?= e($form->objective[$j]) ?>" aria-label="Coeficiente de <?= e($names[$j]) ?> em Z" <?= $err ? 'aria-invalid="true" class="invalido"' : '' ?>>
          <?php if ($err) : ?><small class="erro"><?= e($err) ?></small><?php endif; ?>
        </label>
      <?php endfor; ?>
    </div>
  </fieldset>

  <?php for ($i = 0; $i < $m; $i++) : ?>
    <fieldset class="expressao">
      <legend>Restrição <?= $i + 1 ?></legend>
      <div class="termos">
        <?php for ($j = 0; $j < $n; $j++) : $err = $page->error("a.$i.$j"); ?>
          <label class="termo">
            <span class="termo-nome"><?= $j > 0 ? '+ ' : '' ?><?= sub($names[$j]) ?></span>
            <input type="text" inputmode="decimal" autocomplete="off" name="a[<?= $i ?>][<?= $j ?>]" value="<?= e($form->matrix[$i][$j]) ?>" aria-label="Restrição <?= $i + 1 ?>, <?= e($names[$j]) ?>" <?= $err ? 'aria-invalid="true" class="invalido"' : '' ?>>
            <?php if ($err) : ?><small class="erro"><?= e($err) ?></small><?php endif; ?>
          </label>
        <?php endfor; ?>
        <span class="termo termo-fim">
          <select name="op[<?= $i ?>]" aria-label="Sinal da restrição <?= $i + 1 ?>">
            <?php foreach ($operators as $value => $symbol) : ?>
              <option value="<?= e($value) ?>" <?= $form->operators[$i] === $value ? 'selected' : '' ?>><?= e($symbol) ?></option>
            <?php endforeach; ?>
          </select>
          <?php $err = $page->error("b.$i"); ?>
          <input type="text" inputmode="decimal" autocomplete="off" name="b[<?= $i ?>]" value="<?= e($form->rhs[$i]) ?>" aria-label="Lado direito da restrição <?= $i + 1 ?>" <?= $err ? 'aria-invalid="true" class="invalido"' : '' ?>>
          <?php if ($err) : ?><small class="erro"><?= e($err) ?></small><?php endif; ?>
        </span>
      </div>
    </fieldset>
  <?php endfor; ?>
  <p class="nota mono"><?= implode(', ', array_map('sub', $names)) ?> ≥ 0</p>

  <div class="acoes">
    <button type="submit" name="acao" value="resolver" class="botao primario" id="botao-resolver">Resolver</button>
    <button type="submit" class="botao secundario" formaction="/modelo/baixar" formnovalidate>Salvar modelo</button>
  </div>
  <p class="nota">Aceita vírgula ou ponto decimal e frações como 1/3. Atalho: Ctrl+Enter resolve.</p>
</form>

<form method="post" action="/modelo/carregar" enctype="multipart/form-data" class="carregar">
  <input type="hidden" name="_csrf" value="<?= e($page->csrf) ?>">
  <label class="campo">Carregar modelo salvo (JSON)
    <input type="file" name="modelo" accept="application/json,.json">
  </label>
  <button type="submit" class="botao secundario">Carregar</button>
</form>
