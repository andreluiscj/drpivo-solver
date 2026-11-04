<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

/** Restrição do primal na forma canônica; cada uma gera uma variável dual. */
final readonly class DualRow
{
    /**
     * @param list<float> $coefficients
     */
    public function __construct(
        public array $coefficients,
        public float $rhs,
        public string $variableName,
        public int $sourceRow,
        public DualAdjustment $adjustment,
    ) {
    }
}
