<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\SimplexResult;
use DrPivo\Core\Model\Status;
use DrPivo\Core\Model\Tableau;
use DrPivo\Core\Model\WorkingTableau;

final class Simplex
{
    private const BLAND_AFTER = 60;
    private const MAX_ITERATIONS = 500;

    public function __construct(
        private readonly TableauBuilder $builder = new TableauBuilder(),
        private readonly RatioTest $ratioTest = new RatioTest(),
        private readonly Alternatives $alternatives = new Alternatives(),
    ) {
    }

    public function solve(Problem $problem): SimplexResult
    {
        return $this->run($problem, false, false);
    }

    /** Versão sem quadros intermediários nem alternativas, usada em cada nó do Branch and Bound. */
    public function solveLite(Problem $problem): SimplexResult
    {
        return $this->run($problem, true, false);
    }

    private function run(Problem $problem, bool $lite, bool $isPhaseOne): SimplexResult
    {
        $tableau = $this->builder->build($problem);
        /** @var list<Tableau> $iterations */
        $iterations = [];
        $status = Status::Optimal;
        $pivots = 0;
        $bland = false;

        while (true) {
            $entering = $this->enteringColumn($tableau, $bland);
            if ($entering < 0) {
                if (!$lite) {
                    $iterations[] = $tableau->snapshot();
                }
                break;
            }
            $test = $this->ratioTest->run($tableau, $entering);
            if ($test->row < 0) {
                if (!$lite) {
                    $iterations[] = $tableau->snapshot($entering, null, $test->ratios);
                }
                $status = Status::Unbounded;
                break;
            }
            if (!$lite) {
                $iterations[] = $tableau->snapshot($entering, $test->row, $test->ratios);
            }
            $tableau->pivot($test->row, $entering);
            $pivots++;
            if ($pivots > self::BLAND_AFTER) {
                $bland = true;
            }
            if ($pivots > self::MAX_ITERATIONS) {
                if (!$lite) {
                    $iterations[] = $tableau->snapshot();
                }
                $status = Status::MaxIterations;
                break;
            }
        }

        if ($status === Status::Optimal && $tableau->hasPositiveArtificialInBasis()) {
            $status = Status::Infeasible;
        }

        // No Big M o teste da razão pode falhar com uma artificial positiva na base: isso pode ser
        // inviabilidade e não ilimitação. A fase 1 (objetivo zero, só reduz as artificiais) decide.
        $phaseOne = false;
        if ($status === Status::Unbounded && !$isPhaseOne && $tableau->hasPositiveArtificialInBasis()) {
            $zeroObjective = $problem->withObjective(array_fill(0, $problem->variableCount(), 0.0));
            if ($this->run($zeroObjective, true, true)->status === Status::Infeasible) {
                $status = Status::Infeasible;
                $phaseOne = true;
            }
        }

        $x = $tableau->basicSolution();
        $z = Num::snap($tableau->objectiveValue());
        $alternatives = [];
        $ray = false;
        if ($status === Status::Optimal && !$lite) {
            $set = $this->alternatives->find($tableau, $x);
            $alternatives = $set->alternatives;
            $ray = $set->ray;
        }

        return new SimplexResult($status, $iterations, $x, $z, $tableau->form, $alternatives, $ray, $phaseOne);
    }

    /** Variável que entra: coeficiente mais negativo da linha Z (Bland: a primeira negativa). -1 se ótimo. */
    private function enteringColumn(WorkingTableau $tableau, bool $bland): int
    {
        $entering = -1;
        $bestBigM = 0.0;
        $bestConstant = 0.0;
        foreach ($tableau->form->columns as $j => $column) {
            if ($column->isArtificial() || $tableau->isBasic($j)) {
                continue;
            }
            $m = $tableau->zRowBigM[$j];
            $c = $tableau->zRowConstant[$j];
            if (!BigM::isNegative($m, $c)) {
                continue;
            }
            if ($bland) {
                return $j;
            }
            if ($entering < 0 || BigM::isLess($m, $c, $bestBigM, $bestConstant)) {
                $entering = $j;
                $bestBigM = $m;
                $bestConstant = $c;
            }
        }

        return $entering;
    }
}
