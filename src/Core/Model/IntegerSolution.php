<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class IntegerSolution
{
    /**
     * @param list<int> $x
     */
    public function __construct(public array $x, public float $z, public int $nodeId)
    {
    }
}
