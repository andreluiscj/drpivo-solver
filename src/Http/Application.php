<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\ProblemAnalyzer;
use DrPivo\Input\ModelValidator;
use DrPivo\View\Renderer;

final class Application
{
    public function __construct(private readonly string $root)
    {
    }

    public function handle(Request $request): Response
    {
        $csrf = new Csrf();
        $examples = new ExampleRepository($this->root . '/examples');
        $validator = new ModelValidator();
        $history = new History($csrf);
        $pages = new PageBuilder(new Renderer($this->root . '/templates'), new ProblemAnalyzer(), $validator, $examples, $csrf, $history);
        $resolver = new ResolverController($pages, $examples, $csrf, $history);
        $model = new ModeloController($pages, $validator, $csrf);

        $router = new Router();
        $router->add('GET', '/', $resolver->show(...));
        $router->add('POST', '/', $resolver->submit(...));
        $router->add('POST', '/modelo/baixar', $model->download(...));
        $router->add('POST', '/modelo/carregar', $model->upload(...));

        return $router->dispatch($request);
    }
}
