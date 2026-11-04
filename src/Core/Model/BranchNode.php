<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class BranchNode
{
    /**
     * @param list<float> $x vazio quando o nó foi podado sem resolver
     * @param int|null $branchVariable variável fracionária usada para ramificar
     */
    public function __construct(
        public int $id,
        public ?int $parent,
        public int $depth,
        public ?BoundChange $change,
        public ?Status $lpStatus,
        public array $x,
        public float $z,
        public NodeOutcome $outcome,
        public ?int $branchVariable = null,
    ) {
    }
}
