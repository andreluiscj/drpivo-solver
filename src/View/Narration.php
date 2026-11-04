<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Model\BranchNode;
use DrPivo\Core\Model\NodeOutcome;
use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\SimplexResult;
use DrPivo\Core\Model\Status;

/** Textos que explicam cada quadro e cada nó da árvore. Texto puro: o template escapa. */
final readonly class Narration
{
    public function __construct(private NumberFormat $format)
    {
    }

    public function caption(SimplexResult $result, int $index): string
    {
        $tableau = $result->iterations[$index];
        $form = $result->form;
        $names = $form->columnNames();
        $row = $form->objectiveLabel();
        $prefix = "Quadro $index.";

        if ($tableau->enteringColumn !== null && $tableau->leavingRow !== null) {
            $leaving = $names[$tableau->basis[$tableau->leavingRow]];

            return sprintf(
                '%s Entra %s (coeficiente mais negativo na linha %s), sai %s (menor razão). Elemento pivô = %s.',
                $prefix,
                $names[$tableau->enteringColumn],
                $row,
                $leaving,
                $this->format->num((float) $tableau->pivotElement()),
            );
        }
        if ($tableau->enteringColumn !== null) {
            $entering = $names[$tableau->enteringColumn];
            if ($result->status === Status::Infeasible) {
                return "$prefix Entra $entering, mas nenhuma razão é positiva e ainda há variável artificial positiva na base. A fase 1 (minimizar a soma das artificiais) confirma que não existe solução viável: o problema é inviável.";
            }

            return "$prefix Entra $entering, mas nenhuma razão é positiva: a solução é ilimitada.";
        }

        return match ($result->status) {
            Status::Infeasible => "Quadro $index (final). Nenhum coeficiente negativo, mas uma variável artificial continua na base com valor positivo: o problema é inviável.",
            Status::MaxIterations => "Quadro $index. Limite de iterações atingido.",
            default => "Quadro $index (ótimo). Todos os coeficientes da linha $row são não negativos.",
        };
    }

    public function operations(SimplexResult $result, int $index): string
    {
        $tableau = $result->iterations[$index];
        if ($tableau->enteringColumn === null || $tableau->leavingRow === null) {
            return '';
        }
        $names = $result->form->columnNames();
        $entering = $tableau->enteringColumn;
        $pivotRow = $tableau->leavingRow;
        $new = $names[$entering];
        $label = $result->form->objectiveLabel();
        $nameOf = static fn (int $i): string => $names[$tableau->basis[$i]];

        $lines = [sprintf('Nova linha %s (antes %s) = linha %s ÷ %s', $new, $nameOf($pivotRow), $nameOf($pivotRow), $this->format->num((float) $tableau->pivotElement()))];
        $lines[] = sprintf(
            'Nova linha %s = linha %s − (%s) × nova linha %s',
            $label,
            $label,
            $this->format->bigM($tableau->zRowBigM[$entering], $tableau->zRowConstant[$entering]),
            $new,
        );
        foreach ($tableau->rows as $i => $row) {
            if ($i !== $pivotRow && abs($row[$entering]) > 1e-12) {
                $lines[] = sprintf('Nova linha %s = linha %s − (%s) × nova linha %s', $nameOf($i), $nameOf($i), $this->format->num($row[$entering]), $new);
            }
        }

        return implode("\n", $lines);
    }

    public function ratios(SimplexResult $result, int $index): string
    {
        $tableau = $result->iterations[$index];
        if ($tableau->enteringColumn === null || $tableau->ratios === null) {
            return '';
        }
        $names = $result->form->columnNames();
        $lines = [];
        foreach ($tableau->ratios as $i => $ratio) {
            $name = $names[$tableau->basis[$i]];
            $lines[] = $ratio === null
                ? "$name: coeficiente ≤ 0, fora do teste"
                : sprintf('%s: %s ÷ %s = %s', $name, $this->format->num($tableau->rhs[$i]), $this->format->num($tableau->rows[$i][$tableau->enteringColumn]), $this->format->num($ratio));
        }

        return implode("\n", $lines);
    }

    public function nodeLabel(BranchNode $node, Problem $problem): string
    {
        if ($node->change === null) {
            return $node->outcome === NodeOutcome::GcdCut ? 'Teste do MDC' : 'PL relaxado (original)';
        }

        return sprintf('%s %s %d', $problem->variableName($node->change->variable), $node->change->operator->symbol(), $node->change->bound);
    }

    public function nodeResult(BranchNode $node, Problem $problem): string
    {
        return match ($node->outcome) {
            NodeOutcome::Branched => sprintf('Ramifica em %s = %s', $problem->variableName((int) $node->branchVariable), $this->format->num($node->x[(int) $node->branchVariable])),
            NodeOutcome::Integer => 'Solução inteira, nova melhor',
            NodeOutcome::PrunedByBound => 'Podado por limite',
            NodeOutcome::Infeasible => 'Inviável, podado',
            NodeOutcome::Unbounded => 'Ilimitado, não é possível ramificar',
            NodeOutcome::GcdCut => 'Não existe solução inteira',
        };
    }
}
