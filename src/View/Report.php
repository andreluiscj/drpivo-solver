<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Model\Analysis;

final readonly class Report
{
    public function __construct(private NumberFormat $format, private ModelText $text)
    {
    }

    public function build(Analysis $analysis): string
    {
        $f = $this->format;
        $primal = $analysis->primal;
        $lines = ['DR. PIVÔ: RELATÓRIO', '', $this->text->model($analysis->problem), '', 'Situação: ' . mb_strtolower($primal->status->label())];

        if ($primal->isOptimal()) {
            $lines[] = 'Solução ótima: ' . $f->point($primal->x) . '  Z* = ' . $f->num($primal->z);
            foreach ($primal->alternatives as $alternative) {
                $lines[] = 'Ótimo alternativo: ' . $f->point($alternative->x);
            }
            if ($analysis->integer?->best !== null) {
                $best = $analysis->integer->best;
                $lines[] = 'Ótimo inteiro (Branch and Bound): ' . $f->point($best->x) . '  Z = ' . $f->num($best->z);
            }
            if ($analysis->rounding !== null) {
                $rounding = $analysis->rounding;
                $lines[] = 'Arredondamento simples: ' . $f->point($rounding->nearest) . ' (' . ($rounding->nearestFeasible ? 'viável' : 'inviável') . ')';
                if ($rounding->best !== null) {
                    $lines[] = 'Melhor arredondamento viável: ' . $f->point($rounding->best->x) . '  Z = ' . $f->num($rounding->best->z);
                }
            }
            if ($analysis->dual->isOptimal()) {
                $lines[] = 'Dual: W* = ' . $f->num($analysis->dual->z);
            }
        }

        return implode("\n", $lines) . "\n";
    }
}
