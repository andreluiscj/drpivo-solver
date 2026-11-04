<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

/**
 * Quadro Simplex congelado. A linha Z guarda duas partes por coluna: o coeficiente de M e a constante.
 */
final readonly class Tableau
{
    /**
     * @param list<int> $basis
     * @param list<list<float>> $rows
     * @param list<float> $rhs
     * @param list<float> $zRowConstant
     * @param list<float> $zRowBigM
     * @param list<float|null>|null $ratios
     */
    public function __construct(
        public array $basis,
        public array $rows,
        public array $rhs,
        public array $zRowConstant,
        public array $zRowBigM,
        public float $zConstant,
        public float $zBigM,
        public ?int $enteringColumn = null,
        public ?int $leavingRow = null,
        public ?array $ratios = null,
    ) {
    }

    public function pivotElement(): ?float
    {
        if ($this->enteringColumn === null || $this->leavingRow === null) {
            return null;
        }

        return $this->rows[$this->leavingRow][$this->enteringColumn];
    }
}
