<?php

declare(strict_types=1);

namespace DrPivo\View;

use DrPivo\Core\Geometry;
use DrPivo\Core\Model\Analysis;
use DrPivo\Core\Model\ObjectiveType;
use DrPivo\Core\Model\Operator;
use DrPivo\Core\Model\Problem;
use DrPivo\Core\Model\Region;

/**
 * Gráfico do problema com duas variáveis, em SVG. Cada camada é um <g class="camada camada-NOME">
 * para que o JavaScript possa ligar e desligar.
 */
final class SvgChart
{
    private const WIDTH = 720;
    private const HEIGHT = 540;
    private const MARGIN_LEFT = 58;
    private const MARGIN_RIGHT = 24;
    private const MARGIN_TOP = 20;
    private const MARGIN_BOTTOM = 50;

    private float $maxX = 1.0;
    private float $maxY = 1.0;
    private LabelPlacer $labels;
    private NumberFormat $format;

    public function __construct(private readonly Geometry $geometry = new Geometry())
    {
        $this->labels = new LabelPlacer(0, 0, 0, 0);
        $this->format = new NumberFormat();
    }

    public function build(Analysis $analysis, NumberFormat $format): Chart
    {
        $this->format = $format;
        $problem = $analysis->problem;
        $this->chooseScale($analysis);
        $region = $this->geometry->region($problem, $this->maxX, $this->maxY);
        $this->labels = new LabelPlacer(self::MARGIN_LEFT, self::MARGIN_TOP, self::WIDTH - self::MARGIN_RIGHT, self::HEIGHT - self::MARGIN_BOTTOM);

        $optima = $this->optima($analysis);
        $ties = $this->integerTies($analysis);

        // Ordem de prioridade dos rótulos: o que o usuário mais precisa ver é posicionado primeiro.
        $optimum = $this->optimumLayer($analysis, $optima);
        $integer = $this->integerLayer($analysis, $ties);
        $rounding = $this->roundingLayer($analysis);
        $path = $this->pathLayer($analysis);
        $vertices = $this->verticesLayer($region, $optima, $problem);
        $constraints = $this->constraintsLayer($problem);
        $levels = $this->levelsLayer($analysis, $region);
        $feasibleRegion = $this->relaxedLayer($problem, $region) . $this->regionLayer($region);

        $svg = sprintf(
            '<svg class="grafico-svg" viewBox="0 0 %d %d" role="img" aria-label="Região viável, curvas de nível e solução ótima" data-largura="%d" data-altura="%d">',
            self::WIDTH,
            self::HEIGHT,
            self::WIDTH,
            self::HEIGHT,
        );
        $svg .= $this->defs();
        $svg .= $this->gridLayer();
        $svg .= $this->clipped('regiao', $feasibleRegion);
        $svg .= $this->clipped('restricoes', $constraints);
        $svg .= $this->clipped('niveis', $levels);
        $svg .= $this->clipped('inteiros', $integer['points']);
        $svg .= $this->layer('vertices', $vertices);
        $svg .= $this->layer('caminho', $path);
        $svg .= $this->layer('otimo', $optimum);
        $svg .= $this->layer('inteiros-otimo', $integer['optimum']);
        $svg .= $this->layer('arredondamento', $rounding);
        $svg .= '<g class="aviso-grafico">' . $this->regionNote($region) . '</g>';

        return new Chart($svg . '</svg>', $region->vertices, $ties, count($region->polygon) === 2);
    }

    private function chooseScale(Analysis $analysis): void
    {
        $problem = $analysis->problem;
        $primal = $analysis->primal;
        $vertices = $this->geometry->region($problem, 1, 1)->vertices;
        $mx = 0.0;
        $my = 0.0;
        $consider = static function (array $point) use (&$mx, &$my): void {
            $mx = max($mx, $point[0]);
            $my = max($my, $point[1]);
        };
        array_map($consider, $vertices);
        if ($primal->isOptimal()) {
            $consider($primal->x);
            foreach ($primal->alternatives as $alternative) {
                $consider($alternative->x);
            }
        }
        if ($mx == 0.0 || $my == 0.0 || count($vertices) < 2) {
            foreach ($problem->a as $i => $row) {
                if ($row[0] > 1e-12 && $problem->b[$i] / $row[0] > 0) {
                    $mx = max($mx, $problem->b[$i] / $row[0]);
                }
                if ($row[1] > 1e-12 && $problem->b[$i] / $row[1] > 0) {
                    $my = max($my, $problem->b[$i] / $row[1]);
                }
            }
        }
        $mx = $mx <= 0 ? 5.0 : $mx;
        $my = $my <= 0 ? 5.0 : $my;
        $unbounded = $this->geometry->region($problem, $mx * 1.35 + 1, $my * 1.35 + 1)->unbounded;
        $x0 = $mx * ($unbounded ? 1.6 : 1.3) + 0.5;
        $y0 = $my * ($unbounded ? 1.6 : 1.3) + 0.5;
        $stepX = $this->niceStep($x0 / 8);
        $stepY = $this->niceStep($y0 / 8);
        $this->maxX = ceil($x0 / $stepX) * $stepX;
        $this->maxY = ceil($y0 / $stepY) * $stepY;
    }

    private function niceStep(float $range): float
    {
        $power = 10 ** floor(log10($range));
        $n = $range / $power;

        return ($n < 1.5 ? 1 : ($n < 3 ? 2 : ($n < 7 ? 5 : 10))) * $power;
    }

    private function sx(float $x): float
    {
        return self::MARGIN_LEFT + $x / $this->maxX * (self::WIDTH - self::MARGIN_LEFT - self::MARGIN_RIGHT);
    }

    private function sy(float $y): float
    {
        return self::HEIGHT - self::MARGIN_BOTTOM - $y / $this->maxY * (self::HEIGHT - self::MARGIN_BOTTOM - self::MARGIN_TOP);
    }

    private function defs(): string
    {
        return sprintf(
            '<defs><clipPath id="area-grafico"><rect x="%d" y="%d" width="%d" height="%d"/></clipPath>'
            . '<marker id="seta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" class="seta-ponta"/></marker></defs>',
            self::MARGIN_LEFT,
            self::MARGIN_TOP,
            self::WIDTH - self::MARGIN_LEFT - self::MARGIN_RIGHT,
            self::HEIGHT - self::MARGIN_TOP - self::MARGIN_BOTTOM,
        );
    }

    private function layer(string $name, string $content): string
    {
        return sprintf('<g class="camada camada-%s" data-camada="%s">%s</g>', $name, $name, $content);
    }

    private function clipped(string $name, string $content): string
    {
        return sprintf('<g class="camada camada-%s" data-camada="%s" clip-path="url(#area-grafico)">%s</g>', $name, $name, $content);
    }

    private function line(float $x1, float $y1, float $x2, float $y2, string $attributes): string
    {
        return sprintf('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" %s/>', $x1, $y1, $x2, $y2, $attributes);
    }

    /**
     * @param array{list<float>, list<float>} $segment
     */
    private function segment(array $segment, string $attributes): string
    {
        return $this->line($this->sx($segment[0][0]), $this->sy($segment[0][1]), $this->sx($segment[1][0]), $this->sy($segment[1][1]), $attributes);
    }

    private function gridLayer(): string
    {
        $stepX = $this->niceStep($this->maxX / 8);
        $stepY = $this->niceStep($this->maxY / 8);
        $svg = '<g class="grade">';
        for ($i = 0; $i * $stepX <= $this->maxX + 1e-9; $i++) {
            $x = $i * $stepX;
            $svg .= $this->line($this->sx($x), $this->sy(0), $this->sx($x), $this->sy($this->maxY), 'class="grade-linha"');
            $svg .= sprintf('<text class="eixo-valor" x="%.1f" y="%.1f" text-anchor="middle">%s</text>', $this->sx($x), $this->sy(0) + 18, e($this->format->num($x)));
        }
        for ($i = 0; $i * $stepY <= $this->maxY + 1e-9; $i++) {
            $y = $i * $stepY;
            $svg .= $this->line($this->sx(0), $this->sy($y), $this->sx($this->maxX), $this->sy($y), 'class="grade-linha"');
            $svg .= sprintf('<text class="eixo-valor" x="%.1f" y="%.1f" text-anchor="end">%s</text>', $this->sx(0) - 8, $this->sy($y) + 4, e($this->format->num($y)));
        }
        $svg .= $this->line($this->sx(0), $this->sy(0), $this->sx($this->maxX), $this->sy(0), 'class="eixo"');
        $svg .= $this->line($this->sx(0), $this->sy(0), $this->sx(0), $this->sy($this->maxY), 'class="eixo"');
        $svg .= sprintf('<text class="eixo-nome" x="%.1f" y="%d" text-anchor="end">x₁</text>', $this->sx($this->maxX) - 4, self::HEIGHT - 10);
        $svg .= sprintf('<text class="eixo-nome" x="16" y="%d">x₂</text>', self::MARGIN_TOP + 12);

        return $svg . '</g>';
    }

    private function regionLayer(Region $region): string
    {
        $polygon = $region->polygon;
        $count = count($polygon);
        if ($count >= 3) {
            $points = implode(' ', array_map(fn (array $q): string => sprintf('%.1f,%.1f', $this->sx($q[0]), $this->sy($q[1])), $polygon));

            return sprintf('<polygon class="regiao-viavel" points="%s"/>', $points);
        }
        if ($count === 2) {
            $ends = '';
            foreach ($polygon as $q) {
                $ends .= sprintf('<circle class="regiao-ponta" cx="%.1f" cy="%.1f" r="5"/>', $this->sx($q[0]), $this->sy($q[1]));
            }

            return $this->line($this->sx($polygon[0][0]), $this->sy($polygon[0][1]), $this->sx($polygon[1][0]), $this->sy($polygon[1][1]), 'class="regiao-segmento"')
                . $ends;
        }
        if ($count === 1) {
            return sprintf('<circle class="regiao-ponta" cx="%.1f" cy="%.1f" r="6"/>', $this->sx($polygon[0][0]), $this->sy($polygon[0][1]));
        }

        return '';
    }

    /**
     * Quando uma igualdade reduz a região a um segmento, mostra em tom claro a área que as
     * desigualdades permitem, para o aluno enxergar de onde o segmento sai.
     */
    private function relaxedLayer(Problem $problem, Region $region): string
    {
        if (count($region->polygon) > 2) {
            return '';
        }
        $keep = array_keys(array_filter($problem->operators, static fn (Operator $op): bool => $op !== Operator::Equal));
        if ($keep === [] || count($keep) === count($problem->operators)) {
            return '';
        }
        $relaxed = new Problem(
            $problem->type,
            $problem->c,
            array_map(static fn (int $i): array => $problem->a[$i], $keep),
            array_map(static fn (int $i): Operator => $problem->operators[$i], $keep),
            array_map(static fn (int $i): float => $problem->b[$i], $keep),
        );
        $polygon = $this->geometry->region($relaxed, $this->maxX, $this->maxY)->polygon;
        if (count($polygon) < 3) {
            return '';
        }
        $points = implode(' ', array_map(fn (array $q): string => sprintf('%.1f,%.1f', $this->sx($q[0]), $this->sy($q[1])), $polygon));

        return sprintf('<polygon class="regiao-relaxada" points="%s"/>', $points);
    }

    private function regionNote(Region $region): string
    {
        return match (count($region->polygon)) {
            0 => $this->note('Região viável vazia: nenhum ponto cumpre todas as restrições'),
            1 => $this->note('Região viável: um único ponto'),
            2 => $this->note('Região viável: o segmento escuro. A área clara é o que as desigualdades permitem'),
            default => $region->unbounded ? $this->note('Região ilimitada: continua além da borda do gráfico') : '',
        };
    }

    /** Aviso no topo da área do gráfico, para explicar uma região sem área. */
    private function note(string $text): string
    {
        $width = self::WIDTH - self::MARGIN_LEFT - self::MARGIN_RIGHT;
        $x = self::MARGIN_LEFT + $width / 2;
        $y = self::HEIGHT - self::MARGIN_BOTTOM - 28;

        return sprintf(
            '<rect class="aviso-regiao-fundo" x="%.1f" y="%.1f" width="%.1f" height="30" rx="6"/><text class="aviso-regiao" x="%.1f" y="%.1f" text-anchor="middle">%s</text>',
            $x - 230,
            $y - 20,
            460,
            $x,
            $y,
            e($text),
        );
    }

    /**
     * Trecho da reta a·x + b·y = k dentro da caixa do gráfico, ou null.
     *
     * @return array{list<float>, list<float>}|null
     */
    private function clip(float $a, float $b, float $k): ?array
    {
        $points = [];
        $add = function (float $x, float $y) use (&$points): void {
            if ($x < -1e-9 || $x > $this->maxX + 1e-9 || $y < -1e-9 || $y > $this->maxY + 1e-9) {
                return;
            }
            foreach ($points as $other) {
                if (abs($other[0] - $x) < 1e-9 && abs($other[1] - $y) < 1e-9) {
                    return;
                }
            }
            $points[] = [$x, $y];
        };
        if (abs($b) > 1e-12) {
            $add(0, $k / $b);
            $add($this->maxX, ($k - $a * $this->maxX) / $b);
        }
        if (abs($a) > 1e-12) {
            $add($k / $a, 0);
            $add(($k - $b * $this->maxY) / $a, $this->maxY);
        }

        return count($points) >= 2 ? [$points[0], $points[count($points) - 1]] : null;
    }

    private function constraintsLayer(Problem $problem): string
    {
        $svg = '';
        foreach ($problem->a as $i => $row) {
            $segment = $this->clip($row[0], $row[1], $problem->b[$i]);
            if ($segment === null) {
                continue;
            }
            $color = 'restricao-' . ($i % 8 + 1);
            $dash = $problem->operators[$i] === Operator::Equal ? ' stroke-dasharray="none"' : '';
            $svg .= $this->segment($segment, sprintf('class="restricao %s"%s', $color, $dash));
            $top = $segment[0][1] > $segment[1][1] ? $segment[0] : $segment[1];
            $svg .= $this->labels->place('R' . ($i + 1), $this->sx($top[0]), $this->sy($top[1]), 'rotulo-restricao ' . $color . '-texto', 12);
        }

        return $svg;
    }

    private function levelsLayer(Analysis $analysis, Region $region): string
    {
        $problem = $analysis->problem;
        $primal = $analysis->primal;
        if ($region->vertices === []) {
            return '';
        }
        $optimalZ = $primal->isOptimal() ? $primal->z : null;
        $corners = [0.0, $problem->c[0] * $this->maxX, $problem->c[1] * $this->maxY, $problem->c[0] * $this->maxX + $problem->c[1] * $this->maxY];
        $span = max($corners) - min($corners);
        $step = $span > 0 ? $this->niceStep($span / 8) : 1.0;
        $base = $optimalZ ?? round($problem->objectiveValue($region->vertices[0]) / $step) * $step;

        $svg = '';
        for ($i = -4; $i <= 4; $i++) {
            if ($i === 0 && $optimalZ !== null) {
                continue;
            }
            $level = $base + $i * $step;
            $segment = $this->clip($problem->c[0], $problem->c[1], $level);
            if ($segment === null) {
                continue;
            }
            $svg .= $this->segment($segment, 'class="curva-nivel"');
            $end = $segment[0][1] >= $segment[1][1] ? $segment[0] : $segment[1];
            $svg .= $this->labels->place('Z=' . $this->format->num($level), $this->sx($end[0]), $this->sy($end[1]), 'rotulo-nivel', 11);
        }
        if ($optimalZ !== null) {
            $segment = $this->clip($problem->c[0], $problem->c[1], $optimalZ);
            if ($segment !== null) {
                $svg .= $this->segment($segment, 'class="curva-otima"');
            }
            $svg .= $this->improvementArrow($problem, $region, $primal->x);
        }

        return $svg;
    }

    /**
     * @param list<float> $fallback
     */
    private function improvementArrow(Problem $problem, Region $region, array $fallback): string
    {
        $sign = $problem->type === ObjectiveType::Max ? 1 : -1;
        $dx = $problem->c[0] * $sign / $this->maxX * (self::WIDTH - self::MARGIN_LEFT - self::MARGIN_RIGHT);
        $dy = -$problem->c[1] * $sign / $this->maxY * (self::HEIGHT - self::MARGIN_TOP - self::MARGIN_BOTTOM);
        $length = hypot($dx, $dy);
        if ($length == 0.0) {
            return '';
        }
        $polygon = $region->polygon;
        $center = $polygon === []
            ? $fallback
            : [array_sum(array_column($polygon, 0)) / count($polygon), array_sum(array_column($polygon, 1)) / count($polygon)];
        $x1 = $this->sx($center[0]);
        $y1 = $this->sy($center[1]);

        return $this->line($x1, $y1, $x1 + $dx / $length * 55, $y1 + $dy / $length * 55, 'class="seta-melhora" marker-end="url(#seta)"')
            . $this->labels->place('melhora Z', $x1 + $dx / $length * 55, $y1 + $dy / $length * 55, 'rotulo-seta', 11);
    }

    /**
     * @return list<list<float>>
     */
    private function optima(Analysis $analysis): array
    {
        if (!$analysis->primal->isOptimal()) {
            return [];
        }

        return [$analysis->primal->x, ...array_map(static fn ($alternative): array => $alternative->x, $analysis->primal->alternatives)];
    }

    /**
     * @param list<list<float>> $optima
     */
    private function optimumLayer(Analysis $analysis, array $optima): string
    {
        $svg = '';
        $first = $optima[0] ?? null;
        if ($first === null) {
            return '';
        }
        foreach (array_slice($optima, 1) as $alternative) {
            $svg .= $this->line($this->sx($first[0]), $this->sy($first[1]), $this->sx($alternative[0]), $this->sy($alternative[1]), 'class="segmento-otimo"');
        }
        foreach ($optima as $k => $point) {
            $cx = $this->sx($point[0]);
            $cy = $this->sy($point[1]);
            $svg .= sprintf(
                '<path class="marca-otimo" d="M%.1f,%.1fL%.1f,%.1fL%.1f,%.1fL%.1f,%.1fz"><title>Ótimo %s: Z = %s</title></path>',
                $cx,
                $cy - 10,
                $cx + 10,
                $cy,
                $cx,
                $cy + 10,
                $cx - 10,
                $cy,
                e($this->format->point($point)),
                e($this->format->num($analysis->primal->z)),
            );
            $svg .= $this->labels->place(($k === 0 ? 'Ótimo ' : 'Ótimo alternativo ') . $this->format->point($point), $cx, $cy, 'rotulo-otimo', 12, true);
        }

        return $svg;
    }

    /**
     * @return list<list<int>>
     */
    private function integerTies(Analysis $analysis): array
    {
        $best = $analysis->integer?->best;
        $ties = [];
        if ($best === null) {
            return $ties;
        }
        $problem = $analysis->problem;
        for ($i = 0; $i <= floor($this->maxX); $i++) {
            for ($j = 0; $j <= floor($this->maxY); $j++) {
                $point = [(float) $i, (float) $j];
                if ($problem->isFeasible($point) && abs($problem->objectiveValue($point) - $best->z) < 1e-7) {
                    $ties[] = [$i, $j];
                }
            }
        }

        return $ties;
    }

    /**
     * @param list<list<int>> $ties
     * @return array{points: string, optimum: string}
     */
    private function integerLayer(Analysis $analysis, array $ties): array
    {
        $problem = $analysis->problem;
        $points = '';
        if ((floor($this->maxX) + 1) * (floor($this->maxY) + 1) <= 4000) {
            for ($i = 0; $i <= floor($this->maxX); $i++) {
                for ($j = 0; $j <= floor($this->maxY); $j++) {
                    $point = [(float) $i, (float) $j];
                    if ($problem->isFeasible($point)) {
                        $points .= sprintf(
                            '<circle class="ponto-inteiro" cx="%.1f" cy="%.1f" r="3.2"><title>(%d; %d) Z = %s</title></circle>',
                            $this->sx($i),
                            $this->sy($j),
                            $i,
                            $j,
                            e($this->format->num($problem->objectiveValue($point))),
                        );
                    } else {
                        $points .= sprintf('<circle class="ponto-fora" cx="%.1f" cy="%.1f" r="1.2"/>', $this->sx($i), $this->sy($j));
                    }
                }
            }
        }

        $optimum = '';
        $best = $analysis->integer?->best;
        if ($best !== null) {
            foreach ($ties !== [] ? $ties : [$best->x] as $tie) {
                $optimum .= sprintf(
                    '<circle class="anel-inteiro" cx="%.1f" cy="%.1f" r="9"><title>Ótimo inteiro %s: Z = %s</title></circle>',
                    $this->sx($tie[0]),
                    $this->sy($tie[1]),
                    e($this->format->point($tie)),
                    e($this->format->num($best->z)),
                );
            }
            $optimum .= $this->labels->place('Ótimo inteiro ' . $this->format->point($best->x), $this->sx($best->x[0]), $this->sy($best->x[1]), 'rotulo-inteiro', 12, true);
        }

        return ['points' => $points, 'optimum' => $optimum];
    }

    private function roundingLayer(Analysis $analysis): string
    {
        $rounding = $analysis->rounding;
        if ($rounding === null) {
            return '';
        }
        $class = $rounding->nearestFeasible ? 'viavel' : 'inviavel';
        $cx = $this->sx($rounding->nearest[0]);
        $cy = $this->sy($rounding->nearest[1]);

        return sprintf(
            '<path class="marca-arredondado %s" d="M%.1f,%.1fL%.1f,%.1fM%.1f,%.1fL%.1f,%.1f"><title>Arredondado %s: %s</title></path>',
            $class,
            $cx - 7,
            $cy - 7,
            $cx + 7,
            $cy + 7,
            $cx + 7,
            $cy - 7,
            $cx - 7,
            $cy + 7,
            e($this->format->point($rounding->nearest)),
            $rounding->nearestFeasible ? 'viável' : 'inviável',
        ) . $this->labels->place('Arredondado ' . ($rounding->nearestFeasible ? '' : '(inviável)'), $cx, $cy, 'rotulo-arredondado ' . $class, 11, true);
    }

    private function pathLayer(Analysis $analysis): string
    {
        $path = $analysis->path;
        if (count($path) < 2) {
            return '';
        }
        $points = implode(' ', array_map(fn ($p): string => sprintf('%.1f,%.1f', $this->sx($p->x[0]), $this->sy($p->x[1])), $path));
        $svg = sprintf('<polyline class="caminho-linha" points="%s"/>', $points);
        $seen = [];
        foreach ($path as $point) {
            $key = round($point->x[0] * 1e6) . ':' . round($point->x[1] * 1e6);
            $repeat = $seen[$key] ?? 0;
            $seen[$key] = $repeat + 1;
            $cx = $this->sx($point->x[0]) + $repeat * 16;
            $cy = $this->sy($point->x[1]);
            $svg .= sprintf(
                '<circle class="caminho-ponto" cx="%.1f" cy="%.1f" r="8"><title>Quadro %d: %s%s</title></circle><text class="caminho-numero" x="%.1f" y="%.1f" text-anchor="middle">%d</text>',
                $cx,
                $cy,
                $point->tableauIndex,
                e($this->format->point($point->x)),
                $point->feasible ? '' : ' (fora da região: base com artificial)',
                $cx,
                $cy + 4,
                $point->tableauIndex,
            );
        }

        return $svg;
    }

    /**
     * @param list<list<float>> $optima
     */
    private function verticesLayer(Region $region, array $optima, Problem $problem): string
    {
        $svg = '';
        foreach ($region->vertices as $vertex) {
            $isOptimum = false;
            foreach ($optima as $optimum) {
                if (abs($optimum[0] - $vertex[0]) < 1e-7 && abs($optimum[1] - $vertex[1]) < 1e-7) {
                    $isOptimum = true;
                }
            }
            $cx = $this->sx($vertex[0]);
            $cy = $this->sy($vertex[1]);
            $svg .= sprintf(
                '<circle class="vertice" cx="%.1f" cy="%.1f" r="4.5"><title>Vértice %s: Z = %s</title></circle>',
                $cx,
                $cy,
                e($this->format->point($vertex)),
                e($this->format->num($problem->objectiveValue($vertex))),
            );
            if (!$isOptimum) {
                $svg .= $this->labels->place($this->format->point($vertex), $cx, $cy, 'rotulo-vertice', 11);
            }
        }

        return $svg;
    }
}
