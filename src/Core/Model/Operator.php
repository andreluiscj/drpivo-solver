<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum Operator: string
{
    case LessOrEqual = '<=';
    case Equal = '=';
    case GreaterOrEqual = '>=';

    public function reversed(): self
    {
        return match ($this) {
            self::LessOrEqual => self::GreaterOrEqual,
            self::GreaterOrEqual => self::LessOrEqual,
            self::Equal => self::Equal,
        };
    }

    public function symbol(): string
    {
        return match ($this) {
            self::LessOrEqual => '≤',
            self::GreaterOrEqual => '≥',
            self::Equal => '=',
        };
    }
}
