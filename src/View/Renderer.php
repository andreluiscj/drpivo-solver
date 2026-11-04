<?php

declare(strict_types=1);

namespace DrPivo\View;

final readonly class Renderer
{
    public function __construct(private string $directory)
    {
    }

    /**
     * @param array<string, mixed> $variables
     */
    public function render(string $template, array $variables = []): string
    {
        $file = $this->directory . '/' . $template . '.php';
        if (!is_file($file)) {
            throw new \RuntimeException("Template não encontrado: $template");
        }

        return (function () use ($file, $variables): string {
            extract($variables, EXTR_SKIP);
            ob_start();
            try {
                require $file;

                return (string) ob_get_contents();
            } finally {
                ob_end_clean();
            }
        })();
    }
}
