<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\WorkingTableau;

/**
 * Teste da razão mínima. Em empate, sai a variável de menor índice na base.
 */
final class RatioTest
{
    public function run(WorkingTableau $tableau, int $enteringColumn): RatioTestResult
    {
        $row = -1;
        $minimum = INF;
        $ratios = [];
        foreach ($tableau->rows as $i => $values) {
            $ratios[$i] = null;
            $element = $values[$enteringColumn];
            if ($element > Num::EPS) {
                $ratio = $tableau->rhs[$i] / $element;
                $ratios[$i] = $ratio;
                if ($ratio < $minimum - 1e-12 || (abs($ratio - $minimum) <= 1e-12 && $row >= 0 && $tableau->basis[$i] < $tableau->basis[$row])) {
                    $minimum = $ratio;
                    $row = $i;
                }
            }
        }

        return new RatioTestResult($row, array_values($ratios));
    }
}
