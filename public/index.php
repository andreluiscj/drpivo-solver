<?php

declare(strict_types=1);

use DrPivo\Http\Application;
use DrPivo\Http\Request;

require __DIR__ . '/../vendor/autoload.php';

(new Application(dirname(__DIR__)))->handle(Request::fromGlobals())->send();
