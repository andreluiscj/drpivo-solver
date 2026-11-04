<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class RoundingResult
{
    /**
     * @param list<int> $nearest
     * @param list<RoundedPoint> $combinations todas as combinações de piso e teto
     */
    public function __construct(
        public array $nearest,
        public bool $nearestFeasible,
        public float $nearestZ,
        public array $combinations,
        public ?RoundedPoint $best,
    ) {
    }
}
