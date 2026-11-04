<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\RoundedPoint;
use DrPivo\Core\Model\RoundingResult;

final class Rounding
{
    private const MAX_VARIABLES = 10;

    /**
     * @param list<float> $x solução ótima contínua
     */
    public function round(Problem $problem, array $x): RoundingResult
    {
        $nearest = array_map(static fn (float $v): int => (int) Num::round($v + 1e-12), $x);
        $nearestFloats = array_map(floatval(...), $nearest);

        $combinations = [];
        $best = null;
        $n = count($x);
        if ($n <= self::MAX_VARIABLES) {
            for ($mask = 0; $mask < (1 << $n); $mask++) {
                $point = [];
                foreach ($x as $j => $value) {
                    $point[] = (($mask >> $j) & 1) === 1 ? (int) ceil($value - 1e-9) : (int) floor($value + 1e-9);
                }
                if ($this->contains($combinations, $point)) {
                    continue;
                }
                $floats = array_map(floatval(...), $point);
                $candidate = new RoundedPoint($point, $problem->isFeasible($floats), $problem->objectiveValue($floats));
                $combinations[] = $candidate;
                if ($candidate->feasible && ($best === null || $problem->isBetter($candidate->z, $best->z))) {
                    $best = $candidate;
                }
            }
        }

        return new RoundingResult(
            $nearest,
            $problem->isFeasible($nearestFloats),
            $problem->objectiveValue($nearestFloats),
            $combinations,
            $best,
        );
    }

    /**
     * @param list<RoundedPoint> $combinations
     * @param list<int> $point
     */
    private function contains(array $combinations, array $point): bool
    {
        foreach ($combinations as $existing) {
            if ($existing->x === $point) {
                return true;
            }
        }

        return false;
    }
}
