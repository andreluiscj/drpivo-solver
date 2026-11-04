<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\SimplexResult;

/** Representação em texto puro de modelos e expressões lineares (sem HTML). */
final readonly class ModelText
{
    public function __construct(private NumberFormat $format)
    {
    }

    /**
     * @param list<float> $coefficients
     * @param list<string> $names
     */
    public function linear(array $coefficients, array $names): string
    {
        $text = '';
        foreach ($coefficients as $j => $coefficient) {
            if (abs($coefficient) < 1e-12) {
                continue;
            }
            $magnitude = abs($coefficient);
            $sign = $coefficient < 0 ? ($text !== '' ? ' − ' : '−') : ($text !== '' ? ' + ' : '');
            $text .= $sign . (abs($magnitude - 1) < 1e-12 ? '' : $this->format->num($magnitude)) . $names[$j];
        }

        return $text === '' ? '0' : $text;
    }

    public function model(Problem $problem, string $objectiveName = 'Z'): string
    {
        $names = $problem->variableNameList();
        $text = $problem->type->label() . " $objectiveName = " . $this->linear($problem->c, $names) . "\nsujeito a:\n";
        foreach ($problem->a as $i => $row) {
            $text .= '  R' . ($i + 1) . ': ' . $this->linear($row, $names) . ' ' . $problem->operators[$i]->symbol() . ' ' . $this->format->num($problem->b[$i]) . "\n";
        }

        return $text . '  ' . implode(', ', $names) . ' ≥ 0';
    }

    /** Forma padrão aumentada, como no quadro inicial (antes de eliminar M). */
    public function standardForm(Problem $problem, SimplexResult $result): string
    {
        $form = $result->form;
        $names = $form->columnNames();
        $objective = array_fill(0, count($names), 0.0);
        foreach ($problem->c as $j => $coefficient) {
            $objective[$j] = $form->sign * $coefficient;
        }
        $expression = $this->linear(array_values($objective), $names);
        foreach ($form->columns as $column) {
            if ($column->isArtificial()) {
                $expression .= ' − M' . $column->name;
            }
        }
        $text = ($form->sign < 0 ? 'Max (−Z)' : 'Max Z') . " = $expression\nsujeito a:\n";
        $first = $result->iterations[0];
        foreach ($first->rows as $i => $row) {
            $text .= '  ' . $this->linear($row, $names) . ' = ' . $this->format->num($first->rhs[$i]) . "\n";
        }
        $text .= '  ' . implode(', ', $names) . ' ≥ 0';
        if ($form->flippedRows !== []) {
            $rows = implode(', ', array_map(static fn (int $i): string => 'R' . ($i + 1), $form->flippedRows));
            $text .= "\n  (restrições $rows multiplicadas por −1 para deixar o LD ≥ 0)";
        }

        return $text;
    }
}
