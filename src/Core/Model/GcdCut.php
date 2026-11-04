<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class GcdCut
{
    public function __construct(public int $row, public int $gcd, public float $rhs)
    {
    }
}
