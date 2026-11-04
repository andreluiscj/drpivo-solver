<?php

declare(strict_types=1);

namespace DrPivo\Http;

use DrPivo\Core\Model\Problem;
use DrPivo\Input\ModelForm;
use DrPivo\Input\ModelValidator;

/** Salvar e carregar o modelo como arquivo JSON. */
final class ModeloController
{
    private const MAX_UPLOAD_BYTES = 65536;

    public function __construct(
        private readonly PageBuilder $pages,
        private readonly ModelValidator $validator,
        private readonly Csrf $csrf,
    ) {
    }

    public function download(Request $request): Response
    {
        if (!$this->csrf->isValid($request->postString('_csrf'))) {
            return new Response('Sessão expirada.', 419, ['Content-Type' => 'text/plain; charset=utf-8']);
        }
        $form = ModelForm::fromPost($request->post);
        $validation = $this->validator->validate($form);
        if ($validation->problem === null) {
            return $this->pages->respond($form, true, $request->postString('aba', 'resumo'), $request->postString('formato') === 'fracao');
        }

        return new Response(
            json_encode($validation->problem->toArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) . "\n",
            200,
            [
                'Content-Type' => 'application/json; charset=utf-8',
                'Content-Disposition' => 'attachment; filename="modelo-dr-pivo.json"',
            ],
        );
    }

    public function upload(Request $request): Response
    {
        if (!$this->csrf->isValid($request->postString('_csrf'))) {
            return new Response('Sessão expirada.', 419, ['Content-Type' => 'text/plain; charset=utf-8']);
        }
        $fallback = ModelForm::fromPost([]);
        $file = $request->files['modelo'] ?? null;
        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_string($file['tmp_name'] ?? null)) {
            return $this->pages->respond($fallback, false, notice: 'Escolha um arquivo JSON para carregar.');
        }
        if ((int) ($file['size'] ?? 0) > self::MAX_UPLOAD_BYTES) {
            return $this->pages->respond($fallback, false, notice: 'Arquivo grande demais para ser um modelo.');
        }

        $form = $fallback;
        $valid = false;
        try {
            $data = json_decode((string) file_get_contents($file['tmp_name']), true, 8, JSON_THROW_ON_ERROR);
            $form = ModelForm::fromProblem(Problem::fromArray((array) $data));
            $valid = $form->variableCount() >= ModelForm::MIN_VARIABLES
                && $form->variableCount() <= ModelForm::MAX_VARIABLES
                && $form->constraintCount() >= ModelForm::MIN_CONSTRAINTS
                && $form->constraintCount() <= ModelForm::MAX_CONSTRAINTS
                && $this->validator->validate($form)->isValid();
        } catch (\Throwable) {
            $valid = false;
        }
        if (!$valid) {
            return $this->pages->respond($fallback, false, notice: 'O arquivo não é um modelo válido do Dr. Pivô.');
        }

        return $this->pages->respond($form, true, notice: 'Modelo carregado do arquivo.');
    }
}
