<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class Alternative
{
    /**
     * @param list<float> $x
     */
    public function __construct(
        public array $x,
        public float $z,
        public string $enteringName,
        public Tableau $before,
        public Tableau $after,
    ) {
    }
}
