<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class Column
{
    public function __construct(public string $name, public ColumnKind $kind)
    {
    }

    public function isArtificial(): bool
    {
        return $this->kind === ColumnKind::Artificial;
    }
}
