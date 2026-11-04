<?php

declare(strict_types=1);

namespace DrPivo\Http;

final class Router
{
    /** @var list<array{method: string, regex: string, handler: callable(Request, array<string, string>): Response}> */
    private array $routes = [];

    /**
     * @param callable(Request, array<string, string>): Response $handler
     */
    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = '#^' . preg_replace('/\{(\w+)\}/', '(?P<$1>[A-Za-z0-9_-]+)', $pattern) . '$#';
        $this->routes[] = ['method' => $method, 'regex' => (string) $regex, 'handler' => $handler];
    }

    public function dispatch(Request $request): Response
    {
        $pathMatched = false;
        foreach ($this->routes as $route) {
            if (preg_match($route['regex'], $request->path, $matches) !== 1) {
                continue;
            }
            $pathMatched = true;
            if ($route['method'] === $request->method) {
                $parameters = array_filter($matches, is_string(...), ARRAY_FILTER_USE_KEY);

                return ($route['handler'])($request, $parameters);
            }
        }

        return $pathMatched
            ? new Response('Método não permitido.', 405, ['Content-Type' => 'text/plain; charset=utf-8'])
            : new Response('Página não encontrada.', 404, ['Content-Type' => 'text/plain; charset=utf-8']);
    }
}
