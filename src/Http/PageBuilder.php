<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\Model\Analysis;
use DrPivo\Core\ProblemAnalyzer;
use DrPivo\Input\ModelForm;
use DrPivo\Input\ModelValidator;
use DrPivo\View\ModelText;
use DrPivo\View\NumberFormat;
use DrPivo\View\Page;
use DrPivo\View\Renderer;
use DrPivo\View\Report;

/** Monta a página completa a partir do formulário: valida, resolve e renderiza o layout. */
final class PageBuilder
{
    public function __construct(
        private readonly Renderer $renderer,
        private readonly ProblemAnalyzer $analyzer,
        private readonly ModelValidator $validator,
        private readonly ExampleRepository $examples,
        private readonly Csrf $csrf,
        private readonly History $history,
    ) {
    }

    public function respond(
        ModelForm $form,
        bool $solve,
        string $tab = 'resumo',
        bool $fractions = false,
        ?Example $example = null,
        ?string $notice = null,
    ): Response {
        $errors = [];
        $analysis = null;
        if ($solve) {
            $validation = $this->validator->validate($form);
            $errors = $validation->errors;
            if ($validation->problem !== null) {
                $analysis = $this->analyzer->analyze($validation->problem);
            } else {
                $notice = 'Corrija os campos indicados e resolva novamente.';
            }
        }

        if ($analysis instanceof Analysis) {
            $this->history->record($form, $example, $analysis);
        }

        $format = new NumberFormat($fractions);
        $text = new ModelText($format);
        $page = new Page(
            $form,
            $errors,
            $analysis,
            $this->csrf->token(),
            array_key_exists($tab, Page::TABS) ? $tab : 'resumo',
            $format,
            $text,
            $this->examples->all(),
            $example,
            $notice,
            $analysis instanceof Analysis ? (new Report($format, $text))->build($analysis) : '',
            $this->history->all(),
        );

        return new Response($this->renderer->render('layout', ['page' => $page]));
    }
}
