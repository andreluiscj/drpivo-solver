<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Column;
use DrPivo\Core\Model\ColumnKind;
use DrPivo\Core\Model\Operator;
use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\StandardForm;
use DrPivo\Core\Model\WorkingTableau;

final class TableauBuilder
{
    public function build(Problem $problem): WorkingTableau
    {
        $n = $problem->variableCount();
        $m = $problem->constraintCount();
        $a = $problem->a;
        $b = $problem->b;
        $operators = $problem->operators;
        $flipped = [];

        for ($i = 0; $i < $m; $i++) {
            if ($b[$i] < -Num::EPS) {
                $a[$i] = array_map(static fn (float $v): float => -$v, $a[$i]);
                $b[$i] = -$b[$i];
                $operators[$i] = $operators[$i]->reversed();
                $flipped[] = $i;
            }
        }

        $columns = array_map(static fn (string $name): Column => new Column($name, ColumnKind::Decision), $problem->variableNameList());
        $auxiliaryColumn = [];
        for ($i = 0; $i < $m; $i++) {
            if ($operators[$i] === Operator::LessOrEqual) {
                $auxiliaryColumn[$i] = count($columns);
                $columns[] = new Column('s' . ($i + 1), ColumnKind::Slack);
            } elseif ($operators[$i] === Operator::GreaterOrEqual) {
                $auxiliaryColumn[$i] = count($columns);
                $columns[] = new Column('e' . ($i + 1), ColumnKind::Excess);
            }
        }
        $artificialColumn = [];
        for ($i = 0; $i < $m; $i++) {
            if ($operators[$i] !== Operator::LessOrEqual) {
                $artificialColumn[$i] = count($columns);
                $columns[] = new Column('a' . ($i + 1), ColumnKind::Artificial);
            }
        }

        $columnCount = count($columns);
        $rows = [];
        $basis = [];
        for ($i = 0; $i < $m; $i++) {
            $row = array_fill(0, $columnCount, 0.0);
            foreach ($a[$i] as $j => $coefficient) {
                $row[$j] = $coefficient;
            }
            if ($operators[$i] === Operator::LessOrEqual) {
                $row[$auxiliaryColumn[$i]] = 1.0;
                $basis[$i] = $auxiliaryColumn[$i];
            } else {
                if ($operators[$i] === Operator::GreaterOrEqual) {
                    $row[$auxiliaryColumn[$i]] = -1.0;
                }
                $row[$artificialColumn[$i]] = 1.0;
                $basis[$i] = $artificialColumn[$i];
            }
            $rows[] = $row;
        }

        $sign = $problem->type->sign();
        $zConstant = array_fill(0, $columnCount, 0.0);
        $zBigM = array_fill(0, $columnCount, 0.0);
        foreach ($problem->c as $j => $coefficient) {
            $zConstant[$j] = Num::clean(-$sign * $coefficient);
        }
        foreach ($columns as $j => $column) {
            if ($column->isArtificial()) {
                $zBigM[$j] = 1.0;
            }
        }
        // Elimina M da linha Z das artificiais que começam na base.
        $rhsConstant = 0.0;
        $rhsBigM = 0.0;
        foreach ($basis as $i => $column) {
            if ($columns[$column]->isArtificial()) {
                foreach ($zBigM as $j => $value) {
                    $zBigM[$j] = Num::clean($value - $rows[$i][$j]);
                }
                $rhsBigM = Num::clean($rhsBigM - $b[$i]);
            }
        }

        return new WorkingTableau(
            new StandardForm($columns, $sign, $flipped, $n),
            $rows,
            $b,
            $basis,
            $zConstant,
            $zBigM,
            $rhsConstant,
            $rhsBigM,
        );
    }
}
