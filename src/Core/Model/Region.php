<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class Region
{
    /**
     * @param list<list<float>> $polygon contorno recortado pela caixa do gráfico
     * @param list<list<float>> $vertices vértices reais da região viável
     */
    public function __construct(public array $polygon, public array $vertices, public bool $unbounded)
    {
    }
}
