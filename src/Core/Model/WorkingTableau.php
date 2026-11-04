<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

use DrPivo\Core\Num;

/**
 * Quadro mutável usado durante as iterações. Cópias por clone são independentes porque
 * os arrays do PHP têm semântica de valor.
 */
final class WorkingTableau
{
    /**
     * @param array<int, array<int, float>> $rows
     * @param array<int, float> $rhs
     * @param array<int, int> $basis
     * @param array<int, float> $zRowConstant
     * @param array<int, float> $zRowBigM
     */
    public function __construct(
        public readonly StandardForm $form,
        public array $rows,
        public array $rhs,
        public array $basis,
        public array $zRowConstant,
        public array $zRowBigM,
        public float $zConstant,
        public float $zBigM,
    ) {
    }

    public function rowCount(): int
    {
        return count($this->rows);
    }

    public function columnCount(): int
    {
        return count($this->form->columns);
    }

    public function isBasic(int $column): bool
    {
        return in_array($column, $this->basis, true);
    }

    public function hasPositiveArtificialInBasis(): bool
    {
        foreach ($this->basis as $i => $column) {
            if ($this->form->columns[$column]->isArtificial() && $this->rhs[$i] > 1e-7) {
                return true;
            }
        }

        return false;
    }

    public function pivot(int $pivotRow, int $enteringColumn): void
    {
        $pivot = $this->rows[$pivotRow][$enteringColumn];
        $this->rows[$pivotRow] = array_map(static fn (float $v): float => Num::clean($v / $pivot), $this->rows[$pivotRow]);
        $this->rhs[$pivotRow] = Num::clean($this->rhs[$pivotRow] / $pivot);
        $normalized = $this->rows[$pivotRow];
        $normalizedRhs = $this->rhs[$pivotRow];

        foreach ($this->rows as $i => $row) {
            if ($i === $pivotRow) {
                continue;
            }
            $factor = $row[$enteringColumn];
            if ($factor !== 0.0) {
                foreach ($row as $j => $value) {
                    $this->rows[$i][$j] = Num::clean($value - $factor * $normalized[$j]);
                }
                $this->rhs[$i] = Num::clean($this->rhs[$i] - $factor * $normalizedRhs);
            }
        }

        $factor = $this->zRowConstant[$enteringColumn];
        foreach ($this->zRowConstant as $j => $value) {
            $this->zRowConstant[$j] = Num::clean($value - $factor * $normalized[$j]);
        }
        $this->zConstant = Num::clean($this->zConstant - $factor * $normalizedRhs);

        $factor = $this->zRowBigM[$enteringColumn];
        foreach ($this->zRowBigM as $j => $value) {
            $this->zRowBigM[$j] = Num::clean($value - $factor * $normalized[$j]);
        }
        $this->zBigM = Num::clean($this->zBigM - $factor * $normalizedRhs);

        $this->basis[$pivotRow] = $enteringColumn;
    }

    /**
     * @param list<float|null>|null $ratios
     */
    public function snapshot(?int $enteringColumn = null, ?int $leavingRow = null, ?array $ratios = null): Tableau
    {
        return new Tableau(
            array_values($this->basis),
            array_map(array_values(...), array_values($this->rows)),
            array_values($this->rhs),
            array_values($this->zRowConstant),
            array_values($this->zRowBigM),
            $this->zConstant,
            $this->zBigM,
            $enteringColumn,
            $leavingRow,
            $ratios,
        );
    }

    /**
     * @return list<float>
     */
    public function basicSolution(): array
    {
        $x = array_fill(0, $this->form->decisionCount, 0.0);
        foreach ($this->basis as $i => $column) {
            if ($column < $this->form->decisionCount) {
                $x[$column] = $this->rhs[$i];
            }
        }

        return array_values(array_map(Num::snap(...), $x));
    }

    public function objectiveValue(): float
    {
        return Num::clean($this->form->sign * $this->zConstant);
    }
}
