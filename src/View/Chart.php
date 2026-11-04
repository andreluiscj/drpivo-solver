<?php

declare(strict_types=1);

namespace DrPivo\View;

final readonly class Chart
{
    /**
     * @param list<list<float>> $vertices
     * @param list<list<int>> $integerTies pontos inteiros viáveis com Z igual ao ótimo inteiro
     */
    public function __construct(
        public string $svg,
        public array $vertices,
        public array $integerTies,
        public bool $regionIsSegment,
    ) {
    }
}
