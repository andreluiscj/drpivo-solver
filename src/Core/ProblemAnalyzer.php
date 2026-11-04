<?php

declare(strict_types=1);

namespace DrPivo\Core;

use DrPivo\Core\Model\Analysis;
use DrPivo\Core\Model\Problem;

final class ProblemAnalyzer
{
    public function __construct(
        private readonly Simplex $simplex = new Simplex(),
        private readonly BranchAndBound $branchAndBound = new BranchAndBound(),
        private readonly Rounding $rounding = new Rounding(),
        private readonly Dual $dual = new Dual(),
        private readonly SimplexPath $path = new SimplexPath(),
    ) {
    }

    public function analyze(Problem $problem): Analysis
    {
        $primal = $this->simplex->solve($problem);
        $integer = null;
        $rounding = null;
        if ($primal->isOptimal()) {
            $integer = $this->branchAndBound->solve($problem);
            $rounding = $this->rounding->round($problem, $primal->x);
        }

        $dualModel = $this->dual->build($problem);
        $dualResult = $this->simplex->solve($dualModel->problem);
        $prices = $dualResult->isOptimal() ? $dualModel->shadowPrices($dualResult->x) : null;

        return new Analysis($problem, $primal, $integer, $rounding, $dualModel, $dualResult, $prices, $this->path->of($problem, $primal));
    }
}
