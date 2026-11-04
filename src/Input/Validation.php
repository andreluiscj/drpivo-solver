<?php

declare(strict_types=1);

namespace DrPivo\Input;

use DrPivo\Core\Model\Problem;

final readonly class Validation
{
    /**
     * @param array<string, string> $errors mensagem por campo: c.0, a.1.0, b.2
     */
    public function __construct(public ?Problem $problem, public array $errors)
    {
    }

    public function isValid(): bool
    {
        return $this->problem !== null;
    }
}
