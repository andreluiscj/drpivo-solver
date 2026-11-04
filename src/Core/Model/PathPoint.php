<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

/** Solução básica de um quadro Simplex, vista como ponto no espaço das variáveis de decisão. */
final readonly class PathPoint
{
    /**
     * @param list<float> $x
     */
    public function __construct(public int $tableauIndex, public array $x, public bool $feasible)
    {
    }
}
