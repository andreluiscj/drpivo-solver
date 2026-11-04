<?php

declare(strict_types=1);

namespace DrPivo\Http;

final class Csrf
{
    private const KEY = 'csrf_token';

    public function token(): string
    {
        $this->start();
        if (!isset($_SESSION[self::KEY]) || !is_string($_SESSION[self::KEY])) {
            $_SESSION[self::KEY] = bin2hex(random_bytes(16));
        }

        return $_SESSION[self::KEY];
    }

    public function isValid(string $submitted): bool
    {
        return $submitted !== '' && hash_equals($this->token(), $submitted);
    }

    public function start(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Lax']);
        }
    }
}
