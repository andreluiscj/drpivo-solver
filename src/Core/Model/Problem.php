<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

use DrPivo\Core\Num;

final readonly class Problem
{
    /**
     * @param list<float> $c
     * @param list<list<float>> $a
     * @param list<Operator> $operators
     * @param list<float> $b
     * @param list<string>|null $variableNames
     */
    public function __construct(
        public ObjectiveType $type,
        public array $c,
        public array $a,
        public array $operators,
        public array $b,
        public ?array $variableNames = null,
    ) {
    }

    /**
     * @param array<string, mixed> $data chaves: type, c, A, ops, b
     */
    public static function fromArray(array $data): self
    {
        return new self(
            ObjectiveType::from((string) $data['type']),
            array_map(floatval(...), array_values((array) $data['c'])),
            array_map(static fn (mixed $row): array => array_map(floatval(...), array_values((array) $row)), array_values((array) $data['A'])),
            array_map(static fn (mixed $op): Operator => Operator::from((string) $op), array_values((array) $data['ops'])),
            array_map(floatval(...), array_values((array) $data['b'])),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'type' => $this->type->value,
            'c' => $this->c,
            'A' => $this->a,
            'ops' => array_map(static fn (Operator $op): string => $op->value, $this->operators),
            'b' => $this->b,
        ];
    }

    public function variableCount(): int
    {
        return count($this->c);
    }

    public function constraintCount(): int
    {
        return count($this->a);
    }

    public function variableName(int $index): string
    {
        return $this->variableNames[$index] ?? 'x' . ($index + 1);
    }

    /**
     * @return list<string>
     */
    public function variableNameList(): array
    {
        return array_map($this->variableName(...), array_keys($this->c));
    }

    /**
     * @param list<float> $c
     */
    public function withObjective(array $c): self
    {
        return new self($this->type, $c, $this->a, $this->operators, $this->b, $this->variableNames);
    }

    /**
     * @param list<float> $row
     */
    public function withConstraint(array $row, Operator $operator, float $rhs): self
    {
        return new self($this->type, $this->c, [...$this->a, $row], [...$this->operators, $operator], [...$this->b, $rhs], $this->variableNames);
    }

    public function withRhs(int $row, float $rhs): self
    {
        $b = $this->b;
        $b[$row] = $rhs;

        return new self($this->type, $this->c, $this->a, $this->operators, array_values($b), $this->variableNames);
    }

    /**
     * @param list<float> $x
     */
    public function isFeasible(array $x, float $tolerance = 1e-7): bool
    {
        foreach ($x as $value) {
            if ($value < -$tolerance) {
                return false;
            }
        }
        foreach ($this->a as $i => $row) {
            $lhs = 0.0;
            foreach ($row as $j => $coefficient) {
                $lhs += $coefficient * $x[$j];
            }
            $slack = $tolerance * max(1.0, abs($this->b[$i]));
            $violated = match ($this->operators[$i]) {
                Operator::LessOrEqual => $lhs > $this->b[$i] + $slack,
                Operator::GreaterOrEqual => $lhs < $this->b[$i] - $slack,
                Operator::Equal => abs($lhs - $this->b[$i]) > $slack,
            };
            if ($violated) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param list<float> $x
     */
    public function objectiveValue(array $x): float
    {
        $sum = 0.0;
        foreach ($this->c as $j => $coefficient) {
            $sum += $coefficient * $x[$j];
        }

        return Num::clean($sum);
    }

    public function isBetter(float $z1, float $z2): bool
    {
        return $this->type === ObjectiveType::Max ? $z1 > $z2 + 1e-9 : $z1 < $z2 - 1e-9;
    }
}
