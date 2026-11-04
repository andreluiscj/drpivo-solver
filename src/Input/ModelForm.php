<?php

declare(strict_types=1);

namespace DrPivo\Input;

use DrPivo\Core\Model\Problem;
use DrPivo\Core\Num;

/** Valores do formulário como o usuário digitou, sem interpretar. Preserva entradas inválidas. */
final readonly class ModelForm
{
    public const MIN_VARIABLES = 2;
    public const MAX_VARIABLES = 6;
    public const MIN_CONSTRAINTS = 1;
    public const MAX_CONSTRAINTS = 8;

    /**
     * @param list<string> $objective
     * @param list<list<string>> $matrix
     * @param list<string> $operators
     * @param list<string> $rhs
     */
    public function __construct(
        public string $type,
        public array $objective,
        public array $matrix,
        public array $operators,
        public array $rhs,
    ) {
    }

    public function variableCount(): int
    {
        return count($this->objective);
    }

    public function constraintCount(): int
    {
        return count($this->matrix);
    }

    /**
     * @param array<array-key, mixed> $post
     */
    public static function fromPost(array $post): self
    {
        $n = self::clamp((int) self::scalar($post['n'] ?? null, '2'), self::MIN_VARIABLES, self::MAX_VARIABLES);
        $m = self::clamp((int) self::scalar($post['m'] ?? null, '1'), self::MIN_CONSTRAINTS, self::MAX_CONSTRAINTS);
        $c = (array) ($post['c'] ?? []);
        $a = (array) ($post['a'] ?? []);
        $op = (array) ($post['op'] ?? []);
        $b = (array) ($post['b'] ?? []);

        $objective = [];
        for ($j = 0; $j < $n; $j++) {
            $objective[] = self::scalar($c[$j] ?? null, '0');
        }
        $matrix = [];
        $operators = [];
        $rhs = [];
        for ($i = 0; $i < $m; $i++) {
            $row = (array) ($a[$i] ?? []);
            $line = [];
            for ($j = 0; $j < $n; $j++) {
                $line[] = self::scalar($row[$j] ?? null, '0');
            }
            $matrix[] = $line;
            $symbol = self::scalar($op[$i] ?? null, '<=');
            $operators[] = in_array($symbol, ['<=', '>=', '='], true) ? $symbol : '<=';
            $rhs[] = self::scalar($b[$i] ?? null, '0');
        }
        $type = self::scalar($post['type'] ?? null, 'min') === 'max' ? 'max' : 'min';

        return new self($type, $objective, $matrix, $operators, $rhs);
    }

    public static function fromProblem(Problem $problem): self
    {
        $text = static fn (float $v): string => str_replace('.', ',', (string) (Num::round($v * 1e8) / 1e8));

        return new self(
            $problem->type->value,
            array_map($text, $problem->c),
            array_map(static fn (array $row): array => array_map($text, $row), $problem->a),
            array_map(static fn ($op): string => $op->value, $problem->operators),
            array_map($text, $problem->b),
        );
    }

    /** Muda as dimensões mantendo o que já foi digitado; células novas começam em 0. */
    public function resized(int $variables, int $constraints): self
    {
        $variables = self::clamp($variables, self::MIN_VARIABLES, self::MAX_VARIABLES);
        $constraints = self::clamp($constraints, self::MIN_CONSTRAINTS, self::MAX_CONSTRAINTS);
        $objective = [];
        for ($j = 0; $j < $variables; $j++) {
            $objective[] = $this->objective[$j] ?? '0';
        }
        $matrix = [];
        $operators = [];
        $rhs = [];
        for ($i = 0; $i < $constraints; $i++) {
            $row = [];
            for ($j = 0; $j < $variables; $j++) {
                $row[] = $this->matrix[$i][$j] ?? '0';
            }
            $matrix[] = $row;
            $operators[] = $this->operators[$i] ?? '<=';
            $rhs[] = $this->rhs[$i] ?? '0';
        }

        return new self($this->type, $objective, $matrix, $operators, $rhs);
    }

    private static function scalar(mixed $value, string $default): string
    {
        return is_string($value) ? mb_substr(trim($value), 0, 30) : $default;
    }

    private static function clamp(int $value, int $min, int $max): int
    {
        return max($min, min($max, $value));
    }
}
