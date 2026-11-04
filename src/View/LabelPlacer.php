<?php

declare(strict_types=1);

namespace DrPivo\View;

/** Posiciona rótulos do gráfico sem sobreposição e sem sair da área de desenho. */
final class LabelPlacer
{
    private const CANDIDATES = [[8, -8], [8, 14], [-8, -8], [-8, 14], [0, -14], [0, 22], [14, 0], [-14, 0]];

    private const EXTRA_CANDIDATES = [[8, -24], [8, 30], [-8, -24], [-8, 30], [8, -40], [8, 46], [-8, -40], [-8, 46], [10, -56], [10, 62], [-10, -56], [-10, 62]];

    /** @var list<array{float, float, float, float}> */
    private array $placed = [];

    public function __construct(
        private readonly float $left,
        private readonly float $top,
        private readonly float $right,
        private readonly float $bottom,
    ) {
    }

    public function place(string $text, float $x, float $y, string $class, int $size = 11, bool $force = false): string
    {
        $width = mb_strlen($text) * $size * 0.68;
        foreach (self::CANDIDATES as [$dx, $dy]) {
            [$box, $anchor] = $this->box($x, $y, $dx, $dy, $width, $size);
            if ($this->fits($box)) {
                return $this->emit($box, $text, $x + $dx, $y + $dy, $anchor, $class, $size);
            }
        }
        if (!$force) {
            return '';
        }

        // Rótulo obrigatório: escolhe a posição, dentro da área, com menor sobreposição.
        $best = null;
        $bestOverlap = INF;
        foreach ([...self::CANDIDATES, ...self::EXTRA_CANDIDATES] as [$dx, $dy]) {
            [$box, $anchor] = $this->box($x, $y, $dx, $dy, $width, $size);
            $shiftX = max($this->left - $box[0], min(0.0, $this->right - $box[2]));
            $shiftY = max($this->top - $box[1], min(0.0, $this->bottom - $box[3]));
            $box = [$box[0] + $shiftX, $box[1] + $shiftY, $box[2] + $shiftX, $box[3] + $shiftY];
            $overlap = $this->overlapArea($box);
            if ($overlap < $bestOverlap) {
                $bestOverlap = $overlap;
                $best = [$box, $anchor, $x + $dx + $shiftX, $y + $dy + $shiftY];
            }
        }
        if ($best === null) {
            return '';
        }

        return $this->emit($best[0], $text, $best[2], $best[3], $best[1], $class, $size);
    }

    /**
     * @return array{array{float, float, float, float}, string}
     */
    private function box(float $x, float $y, int $dx, int $dy, float $width, int $size): array
    {
        $anchor = $dx < 0 ? 'end' : ($dx === 0 ? 'middle' : 'start');
        $x1 = match ($anchor) {
            'end' => $x + $dx - $width,
            'middle' => $x - $width / 2,
            default => $x + $dx,
        };

        return [[$x1, $y + $dy - $size, $x1 + $width, $y + $dy + 3], $anchor];
    }

    /**
     * @param array{float, float, float, float} $box
     */
    private function overlapArea(array $box): float
    {
        $total = 0.0;
        foreach ($this->placed as $other) {
            $w = min($box[2], $other[2]) - max($box[0], $other[0]);
            $h = min($box[3], $other[3]) - max($box[1], $other[1]);
            if ($w > 0 && $h > 0) {
                $total += $w * $h;
            }
        }

        return $total;
    }

    /**
     * @param array{float, float, float, float} $box
     */
    private function fits(array $box): bool
    {
        if ($box[0] < $this->left || $box[2] > $this->right || $box[1] < $this->top || $box[3] > $this->bottom) {
            return false;
        }
        foreach ($this->placed as $other) {
            if ($box[0] < $other[2] && $box[2] > $other[0] && $box[1] < $other[3] && $box[3] > $other[1]) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param array{float, float, float, float} $box
     */
    private function emit(array $box, string $text, float $x, float $y, string $anchor, string $class, int $size): string
    {
        $this->placed[] = $box;

        return sprintf(
            '<text class="%s" x="%.1f" y="%.1f" text-anchor="%s" font-size="%d">%s</text>',
            e($class),
            $x,
            $y,
            $anchor,
            $size,
            e($text),
        );
    }
}
