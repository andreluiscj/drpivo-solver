<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\Model\Problem;

final readonly class Example
{
    public function __construct(public string $id, public string $name, public string $note, public Problem $problem, public string $tab = 'resumo', public string $observe = '')
    {
    }
}
