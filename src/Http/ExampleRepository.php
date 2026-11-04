<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\Model\Problem;

final class ExampleRepository
{
    /** @var list<Example>|null */
    private ?array $examples = null;

    public function __construct(private readonly string $directory)
    {
    }

    /**
     * @return list<Example>
     */
    public function all(): array
    {
        if ($this->examples !== null) {
            return $this->examples;
        }
        $files = glob($this->directory . '/*.json') ?: [];
        sort($files);
        $examples = [];
        foreach ($files as $file) {
            $data = json_decode((string) file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);
            $examples[] = new Example(
                (string) preg_replace('/^\d+-/', '', basename($file, '.json')),
                (string) $data['name'],
                (string) $data['note'],
                Problem::fromArray($data),
                (string) ($data['aba'] ?? 'resumo'),
                (string) ($data['observar'] ?? ''),
            );
        }

        return $this->examples = $examples;
    }

    public function find(string $id): ?Example
    {
        foreach ($this->all() as $example) {
            if ($example->id === $id) {
                return $example;
            }
        }

        return null;
    }
}
