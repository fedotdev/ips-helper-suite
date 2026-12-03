<div align="center">

# IPS Helper Suite

### Агентное решение для PLM-системы Intermech Professional Solutions 9.x (IPS)

![Platform](https://img.shields.io/badge/Platform-OpenCode%20%7C%20SKILL.md%20%2B%20MCP-blue?style=flat-square)
![IPS](https://img.shields.io/badge/IPS-9.x-informational?style=flat-square)
[![IPS-MCP](https://img.shields.io/badge/IPS--MCP-v0.2%20%2F%20v0.3-success?style=flat-square)](https://github.com/fedotdev/IPS-MCP)

Наставник и рабочий набор инструментов для конструкторов, технологов, программистов и администраторов IPS: интерфейс и ГОСТы ЕСТД/ЕСКД, C#/API, read-only анализ ЕТП, бизнес-процессы Workflow и воспроизводимые Code Mode рецепты.

[Быстрый старт](#быстрый-старт) • [Компоненты](#компоненты) • [Code Mode и IPS-MCP](#code-mode-и-ips-mcp) • [Структура](#структура-проекта) • [Проверка](#проверка-и-тесты)

</div>

> [!NOTE]
> По умолчанию доступ к живой базе IPS через MCP работает в режиме **только чтения** (`IPS_ENABLE_WRITE=false`).

## Возможности

- **Автоматическая маршрутизация:** агент сам выбирает нужный предметный навык по намерению запроса; slash-команды (`/ips-*`) остаются необязательными ярлыками.
- **Четыре специализированных навыка:** интерфейс и ГОСТ (`ips-system-helper`), C#/SDK/настройка (`ips-programmer`), live-данные ЕТП (`ips-technologist`) и бизнес-процессы IWF/Workflow (`ips-workflow`).
- **Интеграция с IPS-MCP v0.2 / v0.3:** сервер подключается под ключом `"intermech-plm"` (с обратной совместимостью с `"ips"`), использует ленивый кэш метаданных `metadata_cache.db`, поиск `ips_search_objects` и Swagger-метадиспетчер `ips_api_*`, который скачивает файлы через `save_to`.
- **Code Mode рецепты (`recipes/`):** готовые read-only JS-сценарии для встроенного `execute` в OpenCode. Пагинация, фильтрация и агрегация выполняются локально без лишних ходов модели.
- **Чистый поиск по базе знаний:** корневые карты [`manuals/INDEX.md`](manuals/INDEX.md) и [`references/INDEX.md`](references/INDEX.md) плюс `.rgignore`, который отсекает шум и бинарные файлы от `grep`.
- **Без захардкоженных путей:** все ссылки в инструкциях и скиллах заданы относительно корня сьюта.

## Быстрый старт

### Требования

- **OpenCode** (основная платформа, под неё заточены автоустановка `opencode.json` и JS-рецепты для Code Mode `execute`). Сами скиллы (`SKILL.md`) и сервер `IPS-MCP` работают и в других клиентах с поддержкой стандарта `SKILL.md` и MCP (Claude Code, Cursor, VS Code).
- **Node.js ≥ 18:** нужен для npm-установщика и чтобы проверять синтаксис JS-рецептов
- **Python ≥ 3.10:** нужен, чтобы запускать [IPS-MCP](https://github.com/fedotdev/IPS-MCP), локальный конвертер `iwf.py` и `evals/`

### Установка через npm (рекомендуется)

Запустите команду из каталога рядом с `IPS-MCP`. Скрипт `scripts/postinstall.mjs` скопирует сьют, пропишет скиллы и настроит MCP-сервер `"intermech-plm"` в `opencode.json`, а устаревшие дубли `"ips"` и `"plm"` мигрирует автоматически:

```bash
npm install ips-helper-suite-5
```

Если `IPS-MCP` лежит в другом месте, передайте путь явно:

```bash
IPS_MCP_PATH=D:\IPS\IPS-MCP npm install ips-helper-suite-5
```

Переменные окружения: `IPS_SKIP_INSTALL=1` отключает автокопирование, `IPS_PYTHON` задаёт интерпретатор Python, `IPS_ROOT` указывает корень IPS, `IPS_AUDIT_LOG` задаёт путь к журналу аудита.

### Офлайн-установка через PowerShell (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File install-ips-suite.ps1
# или с явным указанием пути и перезаписью:
powershell -ExecutionPolicy Bypass -File install-ips-suite.ps1 -IPSMcpPath 'D:\IPS\IPS-MCP' -Force
```

Оба установщика раскладывают сьют в единую структуру и не копируют тестовые `*-workspace` и `__pycache__`:

```text
<Корень IPS>/
├── IPS-MCP/                  # существующий MCP-сервер (не изменяется)
├── ips-helper-suite-5/       # скиллы, рецепты, руководства, ссылки, .rgignore
└── opencode.json             # skills + MCP-сервер "intermech-plm"
```

### Claude Code и другие платформы

```bash
/plugin marketplace add ips-helper-suite-5
/plugin install ips-system-helper
/plugin install ips-programmer
/plugin install ips-technologist
/plugin install ips-workflow
```

Для других платформ (Cursor, VS Code и др.) подключите корневой `SKILL.md` (маршрутизатор), четыре файла `skills/*/SKILL.md` и зарегистрируйте `IPS-MCP` как локальный stdio-сервер. JS-рецепты из `recipes/` рассчитаны на OpenCode Code Mode (`execute`), а в остальных клиентах используются те же шаги из `recipe.md` через обычные вызовы инструментов MCP.

> [!TIP]
> Задайте вопрос об IPS обычным языком, и основной агент сам подключит нужный навык. Проверить подключение MCP в OpenCode можно командой `opencode mcp list`: сервер `intermech-plm` должен быть в статусе `connected`.

## Компоненты

| Навык | Аудитория и задачи | Доступ к IPS-MCP |
|---|---|---|
| **`ips-system-helper`** | Конструкторы и технологи: работа в интерфейсе IPS, CADMECH, PDMBrowser, диагностика ошибок по точному тексту, оформление КД/ТД по ГОСТ ЕСТД/ЕСКД | По умолчанию не требуется (допустимо read-only чтение ЖЦ/атрибутов) |
| **`ips-programmer`** | Программисты и администраторы: C# / Script Pad, IPS SDK, ревью производительности, метаданные, SQL, XML, интеграция с CAD, Web API ГТП/МО | Read-only по умолчанию; двухфазная запись `prepare → commit` при `IPS_ENABLE_WRITE=true` и роли `prog` |
| **`ips-technologist`** | Технологи: проверка live-данных ЕТП, раскадровки, маршрутов, цехозаходов, операций, оборудования, персонала и нормирования | **Строго read-only** (роль `techno`); запись запрещена безусловно |
| **`ips-workflow`** | Бизнес-процессы IPS Workflow: разбор и проектирование схем согласования, локальная распаковка/упаковка IWF (`iwf.py`), проверка процессов по ID | Read-only поиск и проверка (`ips_search_objects`, `ips_api_*`); запись только по правилам `shared/mcp.md` |

### Локальный инструмент Workflow (`iwf.py`)

Скрипт работает на стандартной библиотеке Python 3.10+ и не подключается к IPS. Он принимает один завершённый `zlib`-поток от смещения 0 (лимит XML 20 МиБ, защищён от DTD/сущностей и не перезаписывает существующие файлы). Все артефакты сохраняются в `output/business-processes/`.

```powershell
python -X utf8 skills/ips-workflow/scripts/iwf.py decode manuals/business-processes
python -X utf8 skills/ips-workflow/scripts/iwf.py encode "output/business-processes/drafts/процесс.xml" --output "drafts/процесс.iwf"
```

Контракт формата и границы MCP описаны в [`skills/ips-workflow/references/iwf-format.md`](skills/ips-workflow/references/iwf-format.md).

## Code Mode и IPS-MCP

Контракт подключения [IPS-MCP](https://github.com/fedotdev/IPS-MCP), роли (`techno`/`prog`), кэш `metadata_cache.db`, Swagger-метадиспетчер `ips_api_*`, двухфазная запись и `DEBUG MODE` собраны в [`shared/mcp.md`](shared/mcp.md).

Для повторяемых read-only обходов в OpenCode Code Mode (`execute`) есть параметризуемые JS-рецепты в [`recipes/`](recipes/README.md):

| Рецепт | Назначение | Основные инструменты |
|---|---|---|
| [`recipes/ips-read-object`](recipes/ips-read-object/recipe.md) | Карточка объекта + пагинированные атрибуты с лимитом страниц | `ips_get_object`, `ips_get_object_attributes` |
| [`recipes/ips-read-composition`](recipes/ips-read-composition/recipe.md) | Прямой состав (с опциональной фильтрацией) + подсчёт по типам и флаг усечения | `ips_get_composition`, `ips_get_composition_filtered` |
| [`recipes/ips-read-etp`](recipes/ips-read-etp/recipe.md) | Переключение роли `techno`, сверка `objectID` + `objectGUID`, корень и дерево ЕТП | `ips_set_role`, `ips_get_current_user`, `ips_get_object`, `ips_get_object_attributes`, `ips_get_composition_tree` |

Все рецепты используют безопасный fallback пространства имён, чтобы работать и на новых, и на старых конфигах OpenCode:

```js
const ips = tools["intermech-plm"] ?? tools.ips;
```

> [!IMPORTANT]
> IPS-MCP остаётся единственным шлюзом к IPS Web API. Рецепты не отправляют прямых HTTP/SQL-запросов, не повторяют `commit` автоматически и соблюдают все разрешения OpenCode и IPS-MCP.

## База знаний и приоритет источников

Перед тем как искать через `grep`, откройте корневые карты [`manuals/INDEX.md`](manuals/INDEX.md) и [`references/INDEX.md`](references/INDEX.md). Файл `.rgignore` автоматически исключает из поиска `portal/`, `output/`, `*-workspace/`, `Zimbra.mhtml`, UUID-дампы чатов и бинарные файлы.

| Приоритет | Расположение | Содержание |
|---|---|---|
| 1 | `manuals/` | Руководства IPS, справка `ips-help-chm/`, примеры скриптов, экспорты `business-processes/`, транскрипты `lessons/` |
| 2 | `manuals/standarts/` | Действующие тексты ГОСТ ЕСТД (23) и ЕСКД (1) с индексами |
| 3 | `references/` | Ответы техподдержки `from-helpdesk/` (заявки `RE-XXXXX`), проверенные кейсы `from-ips-mcp/`, разборы `script-workflow/`, декомпиляция `techcard-decompiled/`, архив `from-perplexity/` |
| 4 | Общие знания | Только с явной пометкой «не подтверждено документами» |

> [!CAUTION]
> Названия пунктов меню, кнопок, атрибутов и API-методов берутся только из подтверждённых источников. IPS сильно кастомизируется под предприятие, поэтому поведение конкретной базы нельзя выдавать за общий стандарт.

## Структура проекта

```text
ips-helper-suite-5/
├── AGENTS.md                        # Правила автоактивации и границы доступа
├── SKILL.md                         # Корневой маршрутизатор
├── opencode.json                    # Шаблон конфигурации OpenCode (skills + intermech-plm)
├── .rgignore                        # Исключения шума для быстрого grep
├── skills/
│   ├── ips-system-helper/           # Помощник по интерфейсу и ГОСТ
│   ├── ips-programmer/              # Программист IPS + references/ (C# perf, ГТП/TechCard)
│   ├── ips-technologist/            # Read-only технолог по live-данным ЕТП
│   └── ips-workflow/                # Бизнес-процессы, scripts/iwf.py, tests/
├── recipes/                         # Read-only JS-рецепты для OpenCode Code Mode
├── shared/                          # Единый контракт IPS-MCP (shared/mcp.md)
├── manuals/                         # Руководства, справка CHM, ГОСТы, уроки (INDEX.md)
├── references/                      # Helpdesk, кейсы IPS-MCP, разборы (INDEX.md)
├── evals/                           # Кейсы маршрутизации и валидатор рецептов (run_evals.py)
├── scripts/postinstall.mjs          # npm postinstall
└── install-ips-suite.ps1            # PowerShell-установщик для Windows
```

## Проверка и тесты

Проверить все 43 eval-кейса, контракты рецептов и синтаксис JS (`node --check`):

```bash
python evals/run_evals.py
```

Запустить 28 юнит-тестов локального IWF-конвертера:

```bash
python -X utf8 -m unittest discover -s skills/ips-workflow/tests -v
```

> [!NOTE]
> Оригинальный системный промпт проекта сохранён в [`original_system-prompt.md`](original_system-prompt.md), а метаданные каталога лежат в [`discovery.json`](discovery.json).
