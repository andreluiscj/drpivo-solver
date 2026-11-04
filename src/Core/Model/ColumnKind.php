<?php

declare(strict_types=1);

namespace DrPivo\Core\Model;

enum ColumnKind
{
    case Decision;
    case Slack;
    case Excess;
    case Artificial;
}
