<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\PathPoint;
use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\SimplexResult;

final class SimplexPath
{
    /**
     * @return list<PathPoint>
     */
    public function of(Problem $problem, SimplexResult $result): array
    {
        $n = $result->form->decisionCount;
        $path = [];
        foreach ($result->iterations as $k => $tableau) {
            $x = array_fill(0, $n, 0.0);
            foreach ($tableau->basis as $i => $column) {
                if ($column < $n) {
                    $x[$column] = $tableau->rhs[$i];
                }
            }
            $x = array_values($x);
            $path[] = new PathPoint($k, $x, $problem->isFeasible($x));
        }

        return $path;
    }
}
