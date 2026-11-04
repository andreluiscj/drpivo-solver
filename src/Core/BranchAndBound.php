<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\BoundChange;
use DrPivo\Core\Model\BranchNode;
use DrPivo\Core\Model\GcdCut;
use DrPivo\Core\Model\IntegerResult;
use DrPivo\Core\Model\IntegerSolution;
use DrPivo\Core\Model\NodeOutcome;
use DrPivo\Core\Model\Operator;
use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\Status;

/**
 * Branch and Bound pelo melhor limitante: expande sempre o nó aberto com melhor Z relaxado.
 * Cada nó é resolvido pelo mesmo Simplex, na versão sem quadros.
 */
final class BranchAndBound
{
    public function __construct(private readonly Simplex $simplex = new Simplex())
    {
    }

    public function solve(Problem $problem, int $maxNodes = 3000, int $maxMilliseconds = 2000): IntegerResult
    {
        $cut = $this->gcdCut($problem);
        if ($cut !== null) {
            $node = new BranchNode(0, null, 0, null, Status::Infeasible, [], 0.0, NodeOutcome::GcdCut);

            return new IntegerResult(null, [$node], false, false, $cut);
        }

        $startedAt = hrtime(true);
        /** @var list<BranchNode> $nodes */
        $nodes = [];
        $best = null;
        $bestZ = 0.0;
        $bestNode = -1;
        $nextId = 0;
        $timedOut = false;
        /** @var list<array{problem: Problem, parent: int|null, change: BoundChange|null, depth: int, bound: float|null, bounds: array<string, int>}> $open */
        $open = [['problem' => $problem, 'parent' => null, 'change' => null, 'depth' => 0, 'bound' => null, 'bounds' => []]];

        while ($open !== [] && count($nodes) < $maxNodes) {
            if ((hrtime(true) - $startedAt) / 1e6 > $maxMilliseconds) {
                $timedOut = true;
                break;
            }
            $current = array_splice($open, $this->pickIndex($problem, $open), 1)[0];

            if ($best !== null && $current['bound'] !== null && !$problem->isBetter($current['bound'], $bestZ)) {
                $nodes[] = new BranchNode($nextId++, $current['parent'], $current['depth'], $current['change'], null, [], $current['bound'], NodeOutcome::PrunedByBound);
                continue;
            }

            $result = $this->simplex->solveLite($current['problem']);
            $id = $nextId++;
            $make = static fn (NodeOutcome $outcome, ?int $branchVariable = null): BranchNode => new BranchNode(
                $id,
                $current['parent'],
                $current['depth'],
                $current['change'],
                $result->status,
                $result->x,
                $result->z,
                $outcome,
                $branchVariable,
            );

            if ($result->status === Status::Infeasible) {
                $nodes[] = $make(NodeOutcome::Infeasible);
                continue;
            }
            if ($result->status !== Status::Optimal) {
                $nodes[] = $make(NodeOutcome::Unbounded);
                continue;
            }
            if ($best !== null && !$problem->isBetter($result->z, $bestZ)) {
                $nodes[] = $make(NodeOutcome::PrunedByBound);
                continue;
            }

            $variable = $this->mostFractional($result->x);
            if ($variable < 0) {
                $nodes[] = $make(NodeOutcome::Integer);
                $best = array_map(static fn (float $v): int => (int) Num::round($v), $result->x);
                $bestZ = $result->z;
                $bestNode = $id;
                continue;
            }

            $nodes[] = $make(NodeOutcome::Branched, $variable);
            $floor = (int) floor($result->x[$variable]);
            foreach ([[Operator::LessOrEqual, $floor], [Operator::GreaterOrEqual, $floor + 1]] as [$operator, $bound]) {
                [$child, $bounds] = $this->withBound($current['problem'], $current['bounds'], $variable, $operator, $bound);
                $open[] = [
                    'problem' => $child,
                    'parent' => $id,
                    'change' => new BoundChange($variable, $operator, $bound),
                    'depth' => $current['depth'] + 1,
                    'bound' => $result->z,
                    'bounds' => $bounds,
                ];
            }
        }

        $solution = null;
        if ($best !== null) {
            $bestZ = Num::snap($problem->objectiveValue(array_map(floatval(...), $best)));
            $solution = new IntegerSolution($best, $bestZ, $bestNode);
        }

        return new IntegerResult($solution, $nodes, $this->isTruncated($problem, $open, $solution), $timedOut);
    }

    /**
     * @param list<array{problem: Problem, parent: int|null, change: BoundChange|null, depth: int, bound: float|null, bounds: array<string, int>}> $open
     */
    private function pickIndex(Problem $problem, array $open): int
    {
        $picked = 0;
        for ($i = 1; $i < count($open); $i++) {
            $candidate = $open[$i];
            $current = $open[$picked];
            if ($current['bound'] === null) {
                break;
            }
            if (
                $candidate['bound'] === null
                || $problem->isBetter($candidate['bound'], $current['bound'])
                || (abs($candidate['bound'] - $current['bound']) <= 1e-9 && $candidate['depth'] > $current['depth'])
            ) {
                $picked = $i;
            }
        }

        return $picked;
    }

    /**
     * @param list<array{problem: Problem, parent: int|null, change: BoundChange|null, depth: int, bound: float|null, bounds: array<string, int>}> $open
     */
    private function isTruncated(Problem $problem, array $open, ?IntegerSolution $best): bool
    {
        if ($open === []) {
            return false;
        }
        if ($best === null) {
            return true;
        }
        foreach ($open as $node) {
            if ($node['bound'] === null || $problem->isBetter($node['bound'], $best->z)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Se o B&B já criou xj ≤ k (ou xj ≥ k), só aperta o valor em vez de repetir a restrição.
     *
     * @param array<string, int> $bounds
     * @return array{Problem, array<string, int>}
     */
    private function withBound(Problem $problem, array $bounds, int $variable, Operator $operator, int $bound): array
    {
        $key = $variable . $operator->value;
        if (isset($bounds[$key])) {
            return [$problem->withRhs($bounds[$key], (float) $bound), $bounds];
        }
        $row = array_fill(0, $problem->variableCount(), 0.0);
        $row[$variable] = 1.0;
        $bounds[$key] = $problem->constraintCount();

        return [$problem->withConstraint(array_values($row), $operator, (float) $bound), $bounds];
    }

    /**
     * @param list<float> $x
     */
    private function mostFractional(array $x): int
    {
        $variable = -1;
        $largest = 0.0;
        foreach ($x as $j => $value) {
            $distance = abs($value - Num::round($value));
            if ($distance > 1e-6 && $distance > $largest) {
                $largest = $distance;
                $variable = $j;
            }
        }

        return $variable;
    }

    /** Numa igualdade com coeficientes inteiros, se o MDC não divide o LD não existe solução inteira. */
    private function gcdCut(Problem $problem): ?GcdCut
    {
        foreach ($problem->a as $i => $row) {
            if ($problem->operators[$i] !== Operator::Equal) {
                continue;
            }
            $rhs = $problem->b[$i];
            if (!$this->isWhole($rhs) || array_filter($row, fn (float $v): bool => !$this->isWhole($v)) !== []) {
                continue;
            }
            $gcd = 0;
            foreach ($row as $coefficient) {
                $gcd = $this->gcd($gcd, (int) $coefficient);
            }
            $divides = $gcd === 0 ? (int) $rhs === 0 : (int) $rhs % $gcd === 0;
            if (!$divides) {
                return new GcdCut($i, $gcd, $rhs);
            }
        }

        return null;
    }

    private function isWhole(float $value): bool
    {
        return is_finite($value) && floor($value) === $value;
    }

    private function gcd(int $a, int $b): int
    {
        $a = abs($a);
        $b = abs($b);
        while ($b !== 0) {
            [$a, $b] = [$b, $a % $b];
        }

        return $a;
    }
}
