<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\Model\Analysis;
use DrPivo\Input\ModelForm;

/** Últimos cálculos da sessão do navegador, do mais novo para o mais antigo. */
final class History
{
    private const KEY = 'historico';
    private const MAX = 10;

    public function __construct(private readonly Csrf $session)
    {
    }

    public function record(ModelForm $form, ?Example $example, Analysis $analysis): void
    {
        $current = $this->all();
        $entry = [
            'id' => (string) (max([0, ...array_map(static fn (array $e): int => (int) $e['id'], $current)]) + 1),
            'label' => $example->name ?? 'Modelo personalizado',
            'example' => $example?->id,
            'form' => [
                'type' => $form->type,
                'objective' => $form->objective,
                'matrix' => $form->matrix,
                'operators' => $form->operators,
                'rhs' => $form->rhs,
            ],
            'status' => $analysis->primal->status->label(),
            'ok' => $analysis->primal->isOptimal(),
            'z' => $analysis->primal->isOptimal() ? $analysis->primal->z : null,
        ];
        // Repetir o mesmo cálculo só o traz para o topo.
        $others = array_values(array_filter(
            $current,
            static fn (array $e): bool => $e['form'] !== $entry['form'] || $e['example'] !== $entry['example'],
        ));
        $_SESSION[self::KEY] = array_slice([$entry, ...$others], 0, self::MAX);
    }

    /** @return list<array<string, mixed>> */
    public function all(): array
    {
        $this->session->start();
        $items = $_SESSION[self::KEY] ?? [];

        return is_array($items) ? array_values($items) : [];
    }

    /** @return array<string, mixed>|null */
    public function find(string $id): ?array
    {
        foreach ($this->all() as $entry) {
            if ($entry['id'] === $id) {
                return $entry;
            }
        }

        return null;
    }
}
