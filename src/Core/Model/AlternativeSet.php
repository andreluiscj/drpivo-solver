<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class AlternativeSet
{
    /**
     * @param list<Alternative> $alternatives
     * @param bool $ray existe variável não básica com coeficiente zero e sem razão positiva: ótimos ao longo de uma semirreta
     */
    public function __construct(public array $alternatives, public bool $ray)
    {
    }
}
