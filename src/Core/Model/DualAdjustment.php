<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum DualAdjustment
{
    case Kept;
    case EqualityFirstPart;
    case EqualitySecondPart;
    case Negated;

    public function label(): string
    {
        return match ($this) {
            self::Kept => 'mantida',
            self::EqualityFirstPart => 'igualdade dividida (parte 1)',
            self::EqualitySecondPart => 'igualdade dividida (parte 2, ×(−1))',
            self::Negated => 'multiplicada por (−1)',
        };
    }

    /** Sinal com que a variável dual entra no preço-sombra da restrição original. */
    public function priceSign(): int
    {
        return match ($this) {
            self::Kept, self::EqualityFirstPart => 1,
            self::EqualitySecondPart, self::Negated => -1,
        };
    }
}
