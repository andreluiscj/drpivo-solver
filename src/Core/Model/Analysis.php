<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

/** Tudo que as abas precisam saber sobre um problema resolvido. */
final readonly class Analysis
{
    /**
     * @param list<float>|null $shadowPrices
     * @param list<PathPoint> $path
     */
    public function __construct(
        public Problem $problem,
        public SimplexResult $primal,
        public ?IntegerResult $integer,
        public ?RoundingResult $rounding,
        public DualModel $dualModel,
        public SimplexResult $dual,
        public ?array $shadowPrices,
        public array $path,
    ) {
    }
}
