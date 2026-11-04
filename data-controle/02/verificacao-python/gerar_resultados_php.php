<?php
// Roda o back-end PHP do Dr. Pivô em cada exemplo e grava os resultados em JSON,
// para o verificar.py comparar com as bibliotecas Python.
declare(strict_types=1);

use DrPivo\Core\ProblemAnalyzer;
use DrPivo\Core\Geometry;
use DrPivo\Core\Model\Tableau;
use DrPivo\Http\ExampleRepository;

$raiz = dirname(__DIR__, 3);
require $raiz . '/vendor/autoload.php';

$saida = [];
foreach ((new ExampleRepository($raiz . '/examples'))->all() as $ex) {
    $a = (new ProblemAnalyzer())->analyze($ex->problem);
    $p = $a->primal;
    $saida[$ex->id] = [
        'nome' => $ex->name,
        'status' => $p->status->value,
        'z' => $p->isOptimal() ? $p->z : null,
        'x' => $p->isOptimal() ? $p->x : null,
        'iteracoes' => count($p->iterations),
        'alternativas' => count($p->alternatives),
        'inteiro_z' => $a->integer?->best?->z,
        'inteiro_x' => $a->integer?->best?->x,
        'nos_branch_and_bound' => $a->integer !== null ? count($a->integer->nodes) : null,
        'dual_status' => $a->dual->status->value,
        'dual_z' => $a->dual->isOptimal() ? $a->dual->z : null,
        'precos_sombra' => $a->shadowPrices,
        'arredondamento_viavel' => $a->rounding !== null,
        'colunas' => $p->form->columnNames(),
        'linhas_invertidas' => $p->form->flippedRows,
        'quadros' => array_map(static fn (Tableau $t): array => [
            'base' => array_map(static fn (int $c): string => $p->form->columnNames()[$c], $t->basis),
            'ld' => $t->rhs,
            'linha_z' => $t->zRowConstant,
            'linha_z_m' => $t->zRowBigM,
            'z' => $t->zConstant,
            'z_m' => $t->zBigM,
            'entra' => $t->enteringColumn === null ? null : $p->form->columnNames()[$t->enteringColumn],
            'sai' => $t->leavingRow === null ? null : $p->form->columnNames()[$t->basis[$t->leavingRow]],
            'pivo' => $t->pivotElement(),
            'razoes' => $t->ratios,
        ], $p->iterations),
        'alternativas_x' => array_map(static fn ($alt): array => $alt->x, $p->alternatives),
        'nos' => $a->integer === null ? [] : array_map(static fn ($n): array => [
            'id' => $n->id, 'pai' => $n->parent, 'profundidade' => $n->depth,
            'corte' => $n->change === null ? null : 'x' . ($n->change->variable + 1) . ' ' . $n->change->operator->value . ' ' . $n->change->bound,
            'desfecho' => $n->outcome->name, 'x' => $n->x, 'z' => $n->z,
        ], $a->integer->nodes),
        'vertices' => $ex->problem->variableCount() === 2 ? (new Geometry())->region($ex->problem, 1000.0, 1000.0)->vertices : null,
        'modelo_dual' => [
            'tipo' => $a->dualModel->problem->type->value,
            'c' => $a->dualModel->problem->c,
            'A' => $a->dualModel->problem->a,
            'ops' => array_map(static fn ($o): string => $o->value, $a->dualModel->problem->operators),
            'b' => $a->dualModel->problem->b,
            'variaveis' => $a->dualModel->problem->variableNameList(),
        ],
    ];
}
file_put_contents(__DIR__ . '/resultados-php.json', json_encode($saida, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
echo "ok\n";
