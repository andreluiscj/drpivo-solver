<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

/** Limite xj ≤ k ou xj ≥ k acrescentado por uma ramificação. */
final readonly class BoundChange
{
    public function __construct(public int $variable, public Operator $operator, public int $bound)
    {
    }
}
