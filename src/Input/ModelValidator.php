<?php

declare(strict_types=1);

namespace DrPivo\Input;

use DrPivo\Core\Model\ObjectiveType;
use DrPivo\Core\Model\Operator;
use DrPivo\Core\Model\Problem;

final class ModelValidator
{
    private const MAX_MAGNITUDE = 1e9;

    public function __construct(private readonly NumberParser $parser = new NumberParser())
    {
    }

    public function validate(ModelForm $form): Validation
    {
        $errors = [];
        $c = [];
        foreach ($form->objective as $j => $text) {
            $c[] = $this->read($text, "c.$j", $errors);
        }
        $a = [];
        $b = [];
        foreach ($form->matrix as $i => $row) {
            $values = [];
            foreach ($row as $j => $text) {
                $values[] = $this->read($text, "a.$i.$j", $errors);
            }
            $a[] = $values;
            $b[] = $this->read($form->rhs[$i], "b.$i", $errors);
        }
        if ($errors !== []) {
            return new Validation(null, $errors);
        }

        return new Validation(
            new Problem(
                ObjectiveType::from($form->type),
                $c,
                $a,
                array_map(static fn (string $op): Operator => Operator::from($op), $form->operators),
                $b,
            ),
            [],
        );
    }

    /**
     * @param array<string, string> $errors
     */
    private function read(string $text, string $field, array &$errors): float
    {
        $value = $this->parser->parse($text);
        if ($value === null) {
            $errors[$field] = 'Número inválido. Use 2,7 ou 1/3.';

            return 0.0;
        }
        if (abs($value) > self::MAX_MAGNITUDE) {
            $errors[$field] = 'Valor grande demais.';

            return 0.0;
        }

        return $value;
    }
}
