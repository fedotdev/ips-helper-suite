<div align="center">

# IPS Дурдом 5
> [!WARNING]
> АЛЬФА ВЕРСИЯ

### Агентное решение для PLM-системы Intermech Professional Solutions 9.x

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
![Platform](https://img.shields.io/badge/Platform-OpenCode-blue?style=flat-square)

Наставник по IPS для конструкторов, технологов и программистов.
Отвечает на вопросы, помогает с интерфейсом, ЕСТД/ЕСКД, скриптами и настройкой.

[Быстрый старт](#быстрый-старт) • [Архитектура](#архитектура) • [Компоненты](#компоненты) • [Источники](#источники)

</div>

---

## Быстрый старт

### npm (рекомендуется)

Один шаг и на Windows, и в корне IPS: пакет сам копирует сьют рядом с `IPS-MCP` и обновляет
`opencode.json` (путь `postinstall` → `scripts/postinstall.mjs`).

```bash
# из корня IPS (там, где лежит IPS-MCP)
npm install ips-helper-suite-5
```

Если автопоиск корня не сработал, укажите IPS-MCP явно:

```bash
IPS_MCP_PATH=D:\IPS\IPS-MCP npm install ips-helper-suite-5
```

### PowerShell (офлайн-копия репозитория)

```powershell
powershell -ExecutionPolicy Bypass -File install-ips-suite.ps1
```

Корень IPS скрипт определяет по `IPS-MCP` (в самом каталоге и в соседних). Если не нашёл —
укажите вручную: `-IPSMcpPath 'D:\IPS\IPS-MCP'` (или `-IpsRoot D:\IPS`). Повторная установка
в существующий каталог — с `-Force`.

Оба способа дают один результат в **`<корень IPS>\ips-helper-suite-5\`**:

```
D:\IPS\
├── IPS-MCP\                     # уже в корне, не трогается
├── ips-helper-suite-5\          # сьют: manuals, references, shared, skills
└── opencode.json                # skills + MCP intermech-plm
```

Пути в `SKILL.md`, `AGENTS.md` и скиллах относительны корню сьюта, поэтому сьют работает из любого каталога. Дочерние скиллы подключаются через `opencode.json → skills`.

Отключить автокопирование при `npm install`: `IPS_SKIP_INSTALL=1`.
Свой интерпретатор MCP: `IPS_PYTHON`, свой путь к MCP: `IPS_MCP_PATH`.

### Claude Code

```bash
/plugin marketplace add ips-helper-suite-5
/plugin install ips-system-helper
/plugin install ips-programmer
/plugin install ips-technologist
/plugin install ips-workflow
```

### Другие платформы

Скопируйте содержимое `skills/ips-system-helper/SKILL.md`, `skills/ips-programmer/SKILL.md`,
`skills/ips-technologist/SKILL.md` и `skills/ips-workflow/SKILL.md` в конфигурацию вашей платформы.

OpenCode V2 читает четыре локальных каталога через `opencode.json → skills: [ ... ]`, а маршрутизатор —
через корневой `SKILL.md`. `opencode.json` обновляется установщиком автоматически.
Изменения подхватываются по релоаду, тестовые каталоги `*-workspace` не попадают в финальную копию.

> [!NOTE]
> Suite совместим с любыми платформами, поддерживающими стандарт SKILL.md (17+ инструментов).

---

## Архитектура

```
ips-helper-suite-5/
├── SKILL.md                  # Оркестратор с таблицей маршрутизации
├── AGENTS.md                 # Активация и маршрутизация для агентов
├── discovery.json            # Метаданные для marketplace
├── manuals/                  # Руководства IPS, транскрипты, примеры скриптов (индекс: manuals/INDEX.md)
│   ├── lessons/              # Транскрипты видеоуроков GMT*.txt + README-индекс
│   └── business-processes/   # Экспорты IWF, независимый XML-эталон, индекс
├── references/               # Проверенные переписки, примеры ответов по ГОСТ (индекс: references/INDEX.md)
│   ├── from-perplexity/      # Разборы из Perplexity: хорошие/плохие кейсы помощи
│   ├── script-workflow/      # Анализы бесед по разработке (скрипты Workflow и др.)
│   ├── from-helpdesk/        # Q&A техподдержки ИНТЕРМЕХ по заявкам RE-XXXXX
│   └── from-ips-mcp/         # Разобранные кейсы IPS-MCP (индекс + cases-2026-11.md)
├── recipes/                  # Read-only JS-рецепты для OpenCode Code Mode (execute)
├── shared/                   # Общие ресурсы (включая shared/mcp.md)
├── install-ips-suite.ps1     # Установка в корень IPS (Windows)
├── scripts/postinstall.mjs   # Тот же результат при npm install
└── skills/
    ├── ips-system-helper/    # Помощник по интерфейсу IPS
    ├── ips-programmer/       # Программист IPS
    ├── ips-technologist/     # Технолог по live-данным ЕТП
    └── ips-workflow/         # Бизнес-процессы и локальный конвертер IWF/XML
```

---

## Компоненты

### /ips-system-helper — Помощник по интерфейсу

Для конструкторов и технологов, работающих через интерфейс IPS.

| Сценарий | Пример |
|----------|--------|
| Навигация и поиск | "Где найти мою спецификацию?" |
| Создание документов | "Как создать ТД в IPS?" |
| Ошибки IPS | "Выдаёт ошибку при сохранении" |
| ЕСТД/ЕСКД, ГОСТ | "Как оформить графу штампа по ГОСТ?" |

### /ips-programmer — Программист IPS

Для программистов и администраторов, работающих с кодом и конфигурацией.

| Сценарий | Пример |
|----------|--------|
| Скрипты C# | "Как написать скрипт для массового обновления?" |
| Настройка метаданных | "Как настроить новый тип объекта?" |
| Интеграция с CAD | "Как интегрировать КОМПАС с IPS?" |
| SQL, импорт/экспорт | "Как выгрузить данные из IPS?" |

### /ips-technologist — Технолог IPS

Read-only анализ live-данных ЕТП через IPS-MCP: маршруты, цехозаходы, операции,
ресурсы и нормирование с фиксацией подтверждённых и неизвестных данных.

| Сценарий | Пример |
|----------|--------|
| ЕТП и маршрут | "Что в ЕТП изделия X?" |
| Операции и цеха | "Покажи операции и цехозаходы" |
| Сопоставление раскадровки | "Проверь операции по данным IPS" |

### /ips-workflow — Бизнес-процессы IPS

Разбор и проектирование схем Workflow, условий, действий, исполнителей и сценариев.
Локальный компонент Python 3.10+ распаковывает IWF и собирает XML-кандидаты обратно в IWF,
используя только стандартную библиотеку. Выход — `output/business-processes/`.

```powershell
python -X utf8 skills/ips-workflow/scripts/iwf.py decode manuals/business-processes
python -X utf8 skills/ips-workflow/scripts/iwf.py encode "output/business-processes/drafts/процесс.xml"
python -X utf8 -m unittest discover -s skills/ips-workflow/tests -v
```

Лимит XML — 20 МиБ; проверяются zlib, завершение потока, отсутствие хвоста и безопасный XML.
Байты XML сохраняются без преобразования. Существующие выходные файлы защищены от перезаписи;
для повторного запуска одного файла используйте `--output` с новым именем.

Через IPS-MCP v0.3.0 доступны карточки, поиск и read-only Swagger-метадиспетчер (`ips_api_search` / `ips_api_call` с `save_to` для скачивания файлов при наличии эндпоинта в каталоге); локальная упаковка не импортирует ничего в IPS.
Индекс образцов: [manuals/business-processes/README.md](manuals/business-processes/README.md).
Полный контракт: [skills/ips-workflow/references/iwf-format.md](skills/ips-workflow/references/iwf-format.md).

> [!TIP]
> Suite автоматически маршрутизирует запросы. Задайте вопрос о IPS — система направит к нужному компоненту.

---

## Источники

Все пути относительны корню сьюта; индексы для быстрого поиска — `manuals/INDEX.md` и `references/INDEX.md`.

| Приоритет | Источник | Содержание |
|-----------|----------|------------|
| 1 | `manuals/` | Руководства IPS, транскрипты обучений, примеры скриптов (`manuals/INDEX.md`) |
| 2 | `references/` | Проверенные переписки, уточнения по ГОСТ, примеры ответов (`references/INDEX.md`): `from-perplexity/`, `script-workflow/`, `from-helpdesk/` (заявки RE-XXXXX; скриншоты в сьют не включены, исходник `Zimbra.mhtml` остался у владельца переписки), `from-ips-mcp/` (`cases-2026-11.md`) |
| 3 | ГОСТы | Актуальные редакции стандартов ЕСТД/ЕСКД (`manuals/standarts/`) |
| 4 | Общие знания | Только с пометкой «не подтверждено документами» |

---

## Правила

> [!WARNING]
> Никогда не выдумывайте названия пунктов меню, кнопок или атрибутов. Если название не подтверждено руководством — напишите «точное название проверьте в вашей конфигурации».

- IPS глубоко настраивается под предприятие — не выдавайте поведение конкретной конфигурации за стандарт
- Диагностика ошибок — только по фактам: запросите точный текст ошибки
- При ошибке — признайте и дайте исправленный ответ
- Честность важнее комфорта: если документ не по ГОСТ — скажите прямо

---

## Ручная проверка

- Имя навыка совпадает с именем каталога.
- В именах навыков нет кириллических символов.
- Версии metadata актуальны.

---

## Связанные разделы

- [Оригинальный системный промпт из проекта](original_system-prompt.md) — определение роли наставника
- `manuals/` — полная документация IPS без фото (индекс: `manuals/INDEX.md`)
- `references/` — проверенные примеры ответов (индекс: `references/INDEX.md`)
- `shared/mcp.md` — контракт IPS-MCP v0.2.0 / v0.3.0 и Code Mode рецепты (`recipes/`)
