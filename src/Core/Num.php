<?php

declare(strict_types=1);

namespace DrPivo\Core;

final class Num
{
    public const EPS = 1e-9;

    public static function clean(float $value): float
    {
        return abs($value) < 1e-10 ? 0.0 : $value;
    }

    /** Arredonda como Math.round do JavaScript (meio para cima), que o PHP round() não faz para negativos. */
    public static function round(float $value): float
    {
        return floor($value + 0.5);
    }

    /** Remove ruído de ponto flutuante (11,4999999999998 vira 11,5) sem alterar valores reais. */
    public static function snap(float $value): float
    {
        $rounded = self::round($value * 1e9) / 1e9;

        return abs($value - $rounded) < 1e-9 * max(1.0, abs($value))
            ? self::clean($rounded)
            : self::clean($value);
    }
}
