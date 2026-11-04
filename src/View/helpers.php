<?php

declare(strict_types=1);

if (!function_exists('e')) {
    function e(string|int|float|null $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

if (!function_exists('sub')) {
    /** Nome de variável com índice subscrito: x1 vira x<sub>1</sub>. HTML já escapado. */
    function sub(string $name): string
    {
        if (preg_match('/^([A-Za-z])(\d+)(.*)$/u', $name, $match) !== 1) {
            return e($name);
        }

        return e($match[1]) . '<sub>' . e($match[2]) . '</sub>' . e($match[3]);
    }
}

if (!function_exists('status_class')) {
    function status_class(DrPivo\Core\Model\Status $status): string
    {
        return match ($status) {
            DrPivo\Core\Model\Status::Optimal => 'selo-ok',
            DrPivo\Core\Model\Status::Infeasible => 'selo-erro',
            default => 'selo-aviso',
        };
    }
}
