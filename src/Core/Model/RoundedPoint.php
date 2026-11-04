<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class RoundedPoint
{
    /**
     * @param list<int> $x
     */
    public function __construct(public array $x, public bool $feasible, public float $z)
    {
    }
}
