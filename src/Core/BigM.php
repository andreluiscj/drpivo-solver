<?php

declare(strict_types=1);

namespace DrPivo\Core;

/**
 * Valores da forma m·M + c comparados lexicograficamente: M é maior que qualquer constante,
 * então a parte de M decide e a constante só desempata. Dispensa escolher um "M grande" numérico.
 */
final class BigM
{
    public static function isNegative(float $m, float $c): bool
    {
        return $m < -Num::EPS || (abs($m) <= Num::EPS && $c < -Num::EPS);
    }

    public static function isZero(float $m, float $c): bool
    {
        return abs($m) <= Num::EPS && abs($c) <= 1e-8;
    }

    public static function isLess(float $m1, float $c1, float $m2, float $c2): bool
    {
        return $m1 < $m2 - Num::EPS || (abs($m1 - $m2) <= Num::EPS && $c1 < $c2 - Num::EPS);
    }
}
