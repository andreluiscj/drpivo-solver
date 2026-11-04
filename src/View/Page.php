<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Model\Analysis;
use DrPivo\Http\Example;
use DrPivo\Input\ModelForm;

/** Dados que o layout e as abas recebem. */
final readonly class Page
{
    public const TABS = [
        'resumo' => 'Resumo',
        'quadros' => 'Quadros Simplex',
        'grafico' => 'Gráfico',
        'inteira' => 'Solução inteira',
        'dual' => 'Dual',
    ];

    /**
     * @param array<string, string> $errors
     * @param list<Example> $examples
     * @param list<array<string, mixed>> $history
     */
    public function __construct(
        public ModelForm $form,
        public array $errors,
        public ?Analysis $analysis,
        public string $csrf,
        public string $tab,
        public NumberFormat $format,
        public ModelText $text,
        public array $examples,
        public ?Example $example,
        public ?string $notice,
        public string $report,
        public array $history = [],
    ) {
    }

    public function error(string $field): ?string
    {
        return $this->errors[$field] ?? null;
    }
}
