<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

final readonly class StandardForm
{
    /**
     * @param list<Column> $columns
     * @param list<int> $flippedRows linhas multiplicadas por -1 para deixar o LD não negativo
     */
    public function __construct(
        public array $columns,
        public int $sign,
        public array $flippedRows,
        public int $decisionCount,
    ) {
    }

    /**
     * @return list<string>
     */
    public function columnNames(): array
    {
        return array_map(static fn (Column $column): string => $column->name, $this->columns);
    }

    public function objectiveLabel(): string
    {
        return $this->sign < 0 ? '−Z' : 'Z';
    }
}
