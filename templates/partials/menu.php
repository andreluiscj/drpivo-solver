<?php
/** @var DrPivo\View\Page $page */
$active = $page->example?->id;
$fmt = $page->format->fractions ? '&formato=fracao' : '';
?>
<nav class="menu" aria-label="Menu principal">
  <details class="menu-grupo" open>
    <summary>Modelos</summary>
    <ul>
      <?php foreach ($page->examples as $example) : ?>
        <li><a href="/?exemplo=<?= e($example->id) ?><?= $fmt ?>" <?= $active === $example->id ? 'aria-current="page"' : '' ?>><?= e($example->name) ?></a></li>
      <?php endforeach; ?>
      <li><a href="/?novo=1<?= $fmt ?>" <?= $page->example === null ? 'aria-current="page"' : '' ?>>Novo modelo</a></li>
    </ul>
  </details>

  <details class="menu-grupo" <?= $page->history !== [] ? 'open' : '' ?>>
    <summary>Últimos cálculos</summary>
    <?php if ($page->history === []) : ?>
      <p class="nota">Nenhum cálculo nesta sessão. Resolva um modelo e ele aparece aqui.</p>
    <?php else : ?>
      <ul>
        <?php foreach ($page->history as $entry) : ?>
          <li>
            <a href="/?calculo=<?= e($entry['id']) ?><?= $fmt ?>">
              <span><?= e($entry['label']) ?></span>
              <small class="<?= $entry['ok'] ? 'selo-ok' : 'selo-erro' ?>"><?= e($entry['status']) ?><?= $entry['z'] !== null ? ', Z = ' . e($page->format->num((float) $entry['z'])) : '' ?></small>
            </a>
          </li>
        <?php endforeach; ?>
      </ul>
    <?php endif; ?>
  </details>
</nav>
