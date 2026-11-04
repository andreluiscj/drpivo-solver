<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Num;

/** Formata números para a tela em português: vírgula decimal ou fração. */
final readonly class NumberFormat
{
    public function __construct(public bool $fractions = false)
    {
    }

    public function num(float $value): string
    {
        $value = Num::clean($value);
        if ($this->fractions) {
            $fraction = $this->fraction($value);
            if ($fraction !== null) {
                return str_replace('-', '−', $fraction);
            }
        }
        $rounded = Num::round($value * 10000) / 10000;
        $text = rtrim(rtrim(number_format($rounded, 4, '.', ''), '0'), '.');
        if ($text === '' || $text === '-0') {
            $text = '0';
        }

        return str_replace(['-', '.'], ['−', ','], $text);
    }

    /**
     * @param list<float|int> $values
     */
    public function point(array $values): string
    {
        return '(' . implode('; ', array_map(fn (float|int $v): string => $this->num((float) $v), $values)) . ')';
    }

    /** Valor da forma m·M + c, como aparece na linha Z. */
    public function bigM(float $m, float $c): string
    {
        if (abs($m) < 1e-9) {
            return $this->num($c);
        }
        $coefficient = abs($m - 1) < 1e-9 ? '' : (abs($m + 1) < 1e-9 ? '−' : $this->num($m));
        $text = $coefficient . 'M';
        if (abs($c) < 1e-9) {
            return $text;
        }

        return $text . ($c < 0 ? ' − ' : ' + ') . $this->num(abs($c));
    }

    /** Fração contínua com denominador até 1000; null se não houver aproximação exata. */
    private function fraction(float $value, int $maxDenominator = 1000): ?string
    {
        $sign = $value < 0 ? -1 : 1;
        $x = abs($value);
        if (abs($x - Num::round($x)) < 1e-9) {
            return (string) ($sign * (int) Num::round($x));
        }
        [$h1, $h0, $k1, $k0] = [1, 0, 0, 1];
        $b = $x;
        for ($iteration = 0; $iteration < 30; $iteration++) {
            $a = (int) floor($b);
            [$h1, $h0] = [$a * $h1 + $h0, $h1];
            [$k1, $k0] = [$a * $k1 + $k0, $k1];
            if ($k1 > $maxDenominator) {
                return null;
            }
            if (abs($x - $h1 / $k1) < 1e-9) {
                return ($sign < 0 ? '-' : '') . $h1 . '/' . $k1;
            }
            $remainder = $b - $a;
            if ($remainder == 0.0) {
                return null;
            }
            $b = 1 / $remainder;
        }

        return null;
    }
}
