<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Input\ModelForm;

final class ResolverController
{
    public function __construct(
        private readonly PageBuilder $pages,
        private readonly ExampleRepository $examples,
        private readonly Csrf $csrf,
        private readonly History $history,
    ) {
    }

    public function show(Request $request): Response
    {
        $tab = $request->queryString('aba');
        $fractions = $request->queryString('formato') === 'fracao';

        if ($request->queryString('novo') !== '') {
            return $this->pages->respond(ModelForm::fromPost(['n' => '2', 'm' => '2']), false, $tab ?: 'resumo', $fractions);
        }

        $entry = $this->history->find($request->queryString('calculo'));
        if ($entry !== null) {
            $example = $this->examples->find((string) $entry['example']);

            return $this->pages->respond(new ModelForm(...$entry['form']), true, $tab ?: ($example->tab ?? 'resumo'), $fractions, $example);
        }

        $example = $this->examples->find($request->queryString('exemplo', 'wyndor')) ?? $this->examples->all()[0];

        return $this->pages->respond(ModelForm::fromProblem($example->problem), true, $tab ?: $example->tab, $fractions, $example);
    }

    public function submit(Request $request): Response
    {
        if (!$this->csrf->isValid($request->postString('_csrf'))) {
            return new Response('Sessão expirada. Volte à página e envie o formulário de novo.', 419, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        $form = ModelForm::fromPost($request->post);
        $tab = $request->postString('aba', 'resumo');
        $fractions = $request->postString('formato') === 'fracao';

        if ($request->postString('acao') === 'redimensionar') {
            return $this->pages->respond($form, false, $tab, $fractions);
        }

        return $this->pages->respond($form, true, $tab, $fractions);
    }
}
