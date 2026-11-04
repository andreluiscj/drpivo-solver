<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\DualAdjustment;
use DrPivo\Core\Model\DualModel;
use DrPivo\Core\Model\DualRow;
use DrPivo\Core\Model\ObjectiveType;
use DrPivo\Core\Model\Operator;
use DrPivo\Core\Model\Problem;

final class Dual
{
    public function build(Problem $primal): DualModel
    {
        $isMax = $primal->type === ObjectiveType::Max;
        $canonical = $isMax ? Operator::LessOrEqual : Operator::GreaterOrEqual;

        $rows = [];
        foreach ($primal->a as $i => $coefficients) {
            $id = $i + 1;
            $operator = $primal->operators[$i];
            $rhs = $primal->b[$i];
            $negated = array_map(static fn (float $v): float => Num::clean(-$v), $coefficients);
            if ($operator === $canonical) {
                $rows[] = new DualRow($coefficients, $rhs, "y$id", $i, DualAdjustment::Kept);
            } elseif ($operator === Operator::Equal) {
                $rows[] = new DualRow($coefficients, $rhs, "y$id'", $i, DualAdjustment::EqualityFirstPart);
                $rows[] = new DualRow($negated, Num::clean(-$rhs), "y$id''", $i, DualAdjustment::EqualitySecondPart);
            } else {
                $rows[] = new DualRow($negated, Num::clean(-$rhs), "y$id", $i, DualAdjustment::Negated);
            }
        }

        $matrix = [];
        foreach (array_keys($primal->c) as $j) {
            $matrix[] = array_map(static fn (DualRow $row): float => $row->coefficients[$j], $rows);
        }

        $problem = new Problem(
            $isMax ? ObjectiveType::Min : ObjectiveType::Max,
            array_map(static fn (DualRow $row): float => $row->rhs, $rows),
            $matrix,
            array_fill(0, $primal->variableCount(), $isMax ? Operator::GreaterOrEqual : Operator::LessOrEqual),
            $primal->c,
            array_map(static fn (DualRow $row): string => $row->variableName, $rows),
        );

        return new DualModel($problem, $rows, $canonical, $primal->constraintCount());
    }
}
