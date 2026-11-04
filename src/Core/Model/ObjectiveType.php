<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum ObjectiveType: string
{
    case Max = 'max';
    case Min = 'min';

    /** O Simplex sempre maximiza: Min Z equivale a Max (-Z). */
    public function sign(): int
    {
        return $this === self::Max ? 1 : -1;
    }

    public function label(): string
    {
        return $this === self::Max ? 'Max' : 'Min';
    }
}
