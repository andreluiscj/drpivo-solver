<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class DualModel
{
    /**
     * @param list<DualRow> $rows
     */
    public function __construct(
        public Problem $problem,
        public array $rows,
        public Operator $canonicalOperator,
        private int $primalConstraintCount,
    ) {
    }

    /**
     * Quanto Z* varia por unidade a mais no LD de cada restrição original.
     *
     * @param list<float> $dualX solução ótima do dual
     * @return list<float>
     */
    public function shadowPrices(array $dualX): array
    {
        $prices = array_fill(0, $this->primalConstraintCount, 0.0);
        foreach ($this->rows as $k => $row) {
            $prices[$row->sourceRow] += $row->adjustment->priceSign() * $dualX[$k];
        }

        return array_values($prices);
    }
}
