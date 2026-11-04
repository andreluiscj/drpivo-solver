<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\Region;

/** Região viável de um problema com duas variáveis. Retas no formato [a, b, k] para a·x + b·y = k. */
final class Geometry
{
    public function region(Problem $problem, float $maxX, float $maxY): Region
    {
        $lines = [];
        foreach ($problem->a as $i => $row) {
            $lines[] = [$row[0], $row[1], $problem->b[$i]];
        }
        $lines[] = [1.0, 0.0, 0.0];
        $lines[] = [0.0, 1.0, 0.0];

        $vertices = [];
        foreach ($this->intersections($lines) as $point) {
            if ($problem->isFeasible($point)) {
                $vertices[] = array_map(Num::clean(...), $point);
            }
        }

        $boxed = [...$lines, [1.0, 0.0, $maxX], [0.0, 1.0, $maxY]];
        $inside = [];
        foreach ($this->intersections($boxed) as $point) {
            if ($point[0] <= $maxX + 1e-9 && $point[1] <= $maxY + 1e-9 && $problem->isFeasible($point)) {
                $inside[] = $point;
            }
        }
        $polygon = $this->convexHull($this->unique($inside));
        $unbounded = false;
        foreach ($polygon as $point) {
            if (abs($point[0] - $maxX) < 1e-7 || abs($point[1] - $maxY) < 1e-7) {
                $unbounded = true;
            }
        }

        return new Region($polygon, $this->unique($vertices), $unbounded);
    }

    /**
     * @param list<list<float>> $lines
     * @return list<list<float>>
     */
    private function intersections(array $lines): array
    {
        $points = [];
        for ($i = 0; $i < count($lines); $i++) {
            for ($j = $i + 1; $j < count($lines); $j++) {
                $point = $this->intersect($lines[$i], $lines[$j]);
                if ($point !== null) {
                    $points[] = $point;
                }
            }
        }

        return $points;
    }

    /**
     * @param list<float> $l1
     * @param list<float> $l2
     * @return list<float>|null
     */
    private function intersect(array $l1, array $l2): ?array
    {
        $det = $l1[0] * $l2[1] - $l1[1] * $l2[0];
        if (abs($det) < 1e-12) {
            return null;
        }

        return [
            ($l1[2] * $l2[1] - $l1[1] * $l2[2]) / $det,
            ($l1[0] * $l2[2] - $l1[2] * $l2[0]) / $det,
        ];
    }

    /**
     * @param list<list<float>> $points
     * @return list<list<float>>
     */
    private function unique(array $points): array
    {
        $result = [];
        foreach ($points as $point) {
            foreach ($result as $other) {
                if (abs($other[0] - $point[0]) < 1e-7 && abs($other[1] - $point[1]) < 1e-7) {
                    continue 2;
                }
            }
            $result[] = $point;
        }

        return $result;
    }

    /**
     * Envoltória convexa (cadeia monótona de Andrew).
     *
     * @param list<list<float>> $points
     * @return list<list<float>>
     */
    private function convexHull(array $points): array
    {
        usort($points, static fn (array $p, array $q): int => ($p[0] <=> $q[0]) ?: ($p[1] <=> $q[1]));
        if (count($points) < 3) {
            return $points;
        }
        $cross = static fn (array $o, array $a, array $b): float => ($a[0] - $o[0]) * ($b[1] - $o[1]) - ($a[1] - $o[1]) * ($b[0] - $o[0]);
        $chain = static function (array $sorted) use ($cross): array {
            $half = [];
            foreach ($sorted as $point) {
                while (count($half) >= 2 && $cross($half[count($half) - 2], $half[count($half) - 1], $point) <= 1e-12) {
                    array_pop($half);
                }
                $half[] = $point;
            }
            array_pop($half);

            return $half;
        };

        return [...$chain($points), ...$chain(array_reverse($points))];
    }
}
