<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Alternative;
use DrPivo\Core\Model\AlternativeSet;
use DrPivo\Core\Model\WorkingTableau;

/**
 * Soluções ótimas múltiplas: no quadro ótimo, uma variável não básica com coeficiente zero
 * na linha Z pode entrar na base sem alterar Z e leva a outro vértice ótimo.
 */
final class Alternatives
{
    public function __construct(private readonly RatioTest $ratioTest = new RatioTest())
    {
    }

    /**
     * @param list<float> $optimalX
     */
    public function find(WorkingTableau $optimal, array $optimalX): AlternativeSet
    {
        $seen = [$optimalX];
        $found = [];
        $ray = false;

        foreach ($optimal->form->columns as $j => $column) {
            if ($column->isArtificial() || $optimal->isBasic($j)) {
                continue;
            }
            if (!BigM::isZero($optimal->zRowBigM[$j], $optimal->zRowConstant[$j])) {
                continue;
            }
            $copy = clone $optimal;
            $test = $this->ratioTest->run($copy, $j);
            if ($test->row < 0) {
                $ray = true;
                continue;
            }
            $before = $copy->snapshot($j, $test->row, $test->ratios);
            $copy->pivot($test->row, $j);
            $x = $copy->basicSolution();
            if ($this->alreadySeen($seen, $x)) {
                continue;
            }
            $seen[] = $x;
            $found[] = new Alternative($x, $copy->objectiveValue(), $column->name, $before, $copy->snapshot());
        }

        return new AlternativeSet($found, $ray);
    }

    /**
     * @param list<list<float>> $seen
     * @param list<float> $x
     */
    private function alreadySeen(array $seen, array $x): bool
    {
        foreach ($seen as $other) {
            $same = true;
            foreach ($other as $i => $value) {
                if (abs($value - $x[$i]) >= 1e-7) {
                    $same = false;
                    break;
                }
            }
            if ($same) {
                return true;
            }
        }

        return false;
    }
}
