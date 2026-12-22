# Материалы проекта

Проект поставляется под именем `gen-ai-bhw`. В каталоге находятся исходники и итоговые материалы для защиты БДЗ.

## Документы

- [Идея игры](idea.txt)
- [Техническое задание](technical-spec.tex) и [PDF](technical-spec.pdf)
- [Спецификация требований](requirements-spec.tex) и [PDF](requirements-spec.pdf)
- [Пояснительная записка](explanatory-note.tex) и [PDF](explanatory-note.pdf)
- [Руководство оператора](operator-manual.tex) и [PDF](operator-manual.pdf)
- [Программа и методика испытаний](test-methodology.tex) и [PDF](test-methodology.pdf)
- [Аудит комплектности и стандартов](standards-audit.md)
- [Журнал работы с ИИ](ai-log.md)
- [План после согласования](plan-after-approval.md)
- `../dist/` — архивы предыдущих релизов игры
- [Демонстрационное видео](rescue-demo.mp4)

## Сборка документов

Из корня проекта можно пересоздать иллюстрации прототипа. Требуются Python 3 и `rsvg-convert`.

```sh
python3 docs/prototype/render.py
```

Для иллюстрации в пояснительной записке используется `docs/figures/game-survey.png`. Снимок можно заменить новым результатом контрольного рейса, затем собрать весь комплект XeLaTeX и `latexmk`:

```sh
cd docs
latexmk -xelatex technical-spec.tex requirements-spec.tex explanatory-note.tex operator-manual.tex test-methodology.tex
```

Файлы `.aux`, `.log`, `.out`, `.toc`, `.xdv`, `.fls` и `.fdb_latexmk` в этом каталоге создаются LaTeX локально и игнорируются Git. В поставку входят исходники `.tex`, итоговые PDF, нужные иллюстрации и видео.

Для запуска игры сборка документов не требуется. Проверка правил из корня проекта:

```sh
node --test game/tests/*.test.mjs
```
