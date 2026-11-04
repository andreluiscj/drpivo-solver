<?php

declare(strict_types=1);

namespace DrPivo\Core;

final readonly class RatioTestResult
{
    /**
     * @param list<float|null> $ratios
     * @param int $row linha que sai, ou -1 quando nenhuma razão é positiva
     */
    public function __construct(public int $row, public array $ratios)
    {
    }
}
