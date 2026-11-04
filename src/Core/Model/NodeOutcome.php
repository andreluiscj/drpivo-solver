<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum NodeOutcome
{
    case Branched;
    case Integer;
    case PrunedByBound;
    case Infeasible;
    case Unbounded;
    case GcdCut;
}
