<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class IntegerResult
{
    /**
     * @param list<BranchNode> $nodes
     */
    public function __construct(
        public ?IntegerSolution $best,
        public array $nodes,
        public bool $truncated,
        public bool $timedOut,
        public ?GcdCut $gcdCut = null,
    ) {
    }
}
