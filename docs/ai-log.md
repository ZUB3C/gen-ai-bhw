# Журнал работы с ИИ

## Исходный запрос

Пользователь поставил задачу в этой рабочей сессии.

> Предположи, что ТЗ было одобрено. Доделай прототип до полноценной игры (реализуй все, что надо), затем я буду вносить правки. Используй саб-агентов, где это уместно

Вместе с этим сообщением Codex использовал [приложение Б к ТЗ](technical-spec.tex) как руководство по реализации. В нём заданы проверочная карта, порядок обработки команд, контрольные маршруты и пограничные случаи. [План после согласования](plan-after-approval.md) определяет ещё две карты и комплект материалов для защиты.

## Распределение работы

Ниже приведены фрагменты фактических поручений основного агента саб-агентам в этой сессии.

- **Карты и отображение.** «Делай game/level.mjs (три расстановки с победными маршрутами для каждой в порядке учебная, проверочная, итоговая, id 'training','survey','deep'; проверочная точная по docs/technical-spec.tex)». Результат — карты «Тихая бухта», «Северный шельф» и «Разлом Нерея», фиксированные маршруты для воспроизведения, отрисовка карты в `game/chart.mjs`.
- **Правила и проверки.** «Реализуй только game/rules.mjs и game/rules.test.mjs, полные правила и все граничные случаи и маршруты из docs/technical-spec.tex и проверки для всех трех карт.» Обработчик принимает движение, поиск и перезапуск. Тесты используют этот же обработчик.
- **Документация.** «По docs/technical-spec.tex и docs/plan-after-approval.md обнови пояснительную записку docs/explanatory-note.tex и PDF, добавь game/README.md (запуск/управление/протокол, маршруты и инструкция демонстрации) и docs/ai-log.md журнал реальных запросов/изменений, короткий корневой README.md со ссылками для запуска.» В инструкции записаны воспроизводимые начальные состояния, команды и конечные показания каждой миссии.

Основной агент связал модули игры с HTML-страницей и панелью управления. Результаты контрольных прогонов записаны в [протоколе испытаний](../game/README.md).

## Изменения в версии 1.1

Три фиксированных маршрута первой версии оставлены для учебного показа. В новой версии основной рейс проходит на карте, которая воспроизводится по числовому сиду. Экспедиция получила увеличенное поле, отдельные параметры воздуха и поиска, а также пассивный гидрофон для определения близости цели. Активный поиск теперь привязан к физической клавише E/У. Успех и авария открывают разные экраны исхода.

Из поручения по генерации — «Делай game/generator.mjs и game/generator.test.mjs. Нужен генератор действительно разнообразных, всегда проходимых экспедиций по seed.» Тесты воспроизводят маршрут спасения для 521 сида через тот же обработчик, что и интерфейс.

Основной агент поручил саб-агенту работу с профилем игрока. Фрагмент поручения — «Реализуй хранилище локальной статистики с очисткой отдельно от сохранённых по seed карт». В `game/profile.mjs` результаты завершённых рейсов и список сохранённых сидов записываются раздельно. В `game/profile.test.mjs` проверены сохранение данных после перезагрузки, сброс статистики, чтение из другой вкладки и временный отказ локального хранилища.

Поручение по документации начиналось фразой «обнови README.md, game/README.md и docs/ai-log.md для версии 1.1». Обновлены команды управления и руководство по экспедициям. Техническое задание, пояснительная записка и видеозапись контрольного рейса относятся к версии 1.0.

Для шапки версии 1.1 использован встроенный ImageGen. Изображение сохранено как [expedition.webp](../game/assets/expedition.webp). Запрос:

> Wide cinematic game concept art for a deep-sea rescue expedition header. Painterly naturalistic scientific illustration with grain and readable silhouettes. A compact weathered golden-ochre civilian research submersible with a glass porthole and two bright headlamp beams swims to the right through a dramatic blue-green basalt canyon, distant light shafts and marine snow. Sub is medium sized near x=72%, y=50%, fitted into central 35% of image height for a panoramic crop. Left half dark quiet blue water for UI overlay. No text, logos or border. Landscape panoramic 3:1.

По пожеланию о карте рейса в итоговый отчёт добавлена полная расстановка баллонов и капсулы. Подобранные предметы отмечены полупрозрачными значками в исходных клетках.

## Обновление баннера экспедиции

По просьбе изменить характер иллюстрации и кириллический шрифт встроенный ImageGen создал новый [баннер](../game/assets/expedition.webp) в стилистике трёхцветной линогравюры. Названия набраны шрифтом Spectral Medium, который поставляется вместе с игрой. Запрос к ImageGen:

> An original three-ink linocut for an oceanographic field journal, wide 3:1 banner, edge to edge dark paper. Near the right two-thirds, in strict side elevation, one small blunt-nosed rescue submersible faces left, its hull a flat ochre shape with three simple dark portholes, a short sail and two skids. From its bow a few thin broken lines point into empty dark water. Layered blue-grey rock ledges only along the bottom edge and far right. Restrained hand-cut marks follow the stone and water; large unworked areas of ink. Ink colours: soot navy, muted mineral blue, faded ochre. Flat matte print, irregular carved edges, confident spare shapes. Put the hull around x=70%, y=48% within the middle third of the height; leave the left half quiet for live text. No lettering, border, paper frame, gradients, dramatic rays, glossy rendering or steampunk details.
