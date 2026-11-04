<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum Status: string
{
    case Optimal = 'optimal';
    case Infeasible = 'infeasible';
    case Unbounded = 'unbounded';
    case MaxIterations = 'maxiter';

    public function label(): string
    {
        return match ($this) {
            self::Optimal => 'Ótima',
            self::Infeasible => 'Inviável',
            self::Unbounded => 'Ilimitada',
            self::MaxIterations => 'Limite de iterações',
        };
    }
}
