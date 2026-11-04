<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class SimplexResult
{
    /**
     * @param list<Tableau> $iterations
     * @param list<float> $x
     * @param list<Alternative> $alternatives
     */
    public function __construct(
        public Status $status,
        public array $iterations,
        public array $x,
        public float $z,
        public StandardForm $form,
        public array $alternatives = [],
        public bool $rayMultiple = false,
        public bool $phase1 = false,
    ) {
    }

    public function isOptimal(): bool
    {
        return $this->status === Status::Optimal;
    }
}
