<?php

declare(strict_types=1);

namespace DrPivo\Input;

/** Lê números como o usuário digita: 2,7  2.7  -1/3  (aceita o sinal de menos tipográfico). */
final class NumberParser
{
    public function parse(string $text): ?float
    {
        $text = str_replace(['−', ' ', ','], ['-', '', '.'], trim($text));
        if ($text === '') {
            return null;
        }
        if (str_contains($text, '/')) {
            $parts = explode('/', $text);
            if (count($parts) !== 2 || !is_numeric($parts[0]) || !is_numeric($parts[1]) || (float) $parts[1] === 0.0) {
                return null;
            }

            return (float) $parts[0] / (float) $parts[1];
        }

        return is_numeric($text) && is_finite((float) $text) ? (float) $text : null;
    }
}
