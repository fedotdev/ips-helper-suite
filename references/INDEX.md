# Индекс справочных материалов (`references/`)

Дополнительные практические материалы: переписка с техподдержкой, кейсы IPS-MCP, разборы скриптов Workflow, декомпилированный код TechCard и исторические заметки. Официальная документация лежит в `../manuals/INDEX.md`.

## Как искать
Выберите нужный подкаталог ниже и запускайте `grep`, ограниченный этим путём (например, `references/from-helpdesk/` или `references/techcard-decompiled/`).

## Разделы

| Папка | Содержание и ограничения | Входной файл |
|---|---|---|
| `from-helpdesk/` | 22 заявки (`RE-XXXXX`) из переписки с техподдержкой Intermech (апрель–октябрь 2026): лицензии, КОМПАС/CADMECH, штампы, почта, процессы, TP Designer, IMBASE. Скриншоты и вложения в сьют не включены (исходник `Zimbra.mhtml` остался у владельца переписки; исключён из `grep`). | [from-helpdesk/README.md](from-helpdesk/README.md) |
| `from-ips-mcp/` | Практические кейсы работы через IPS-MCP ([cases-2026-11.md](from-ips-mcp/cases-2026-11.md): условия Workflow, запись атрибутов, роли, ГТП/ЕТП) и правила ведения DEBUG-журналов. Факты и ID привязаны к конкретной БД, версии IPS и роли. | [from-ips-mcp/README.md](from-ips-mcp/README.md) |
| `script-workflow/` | Разбор разработки C#-скриптов действия «Сценарий» в Workflow (создание поручений, ошибки `Intermech.Office.Server`, обязательные переменные шаблонов, резолв должностей, правка скрипта через MCP). Проверено на IPS 9.0.4. | [script-workflow/README.md](script-workflow/README.md) |
| `techcard-decompiled/` | 7 декомпилированных C#-файлов `Intermech.Interfaces.TechCard` / `Intermech.TechCard.Client`: константы типов объектов (`TechCardConsts.ObjectTypes.cs`), атрибутов (`TechCardConsts.AttributeTypes.cs`), связей (`TechCardConsts.RelTypes.cs`), хелперы маршрутов (`ProcRouteHelper.cs`, `ProcRouteEntryHelper.cs`) и классификации (`TechCardClientClassifyObjectHelper.cs`, `TechCardClientClassifyObjectService.cs`). | `techcard-decompiled/*.cs` |
| `from-perplexity/` | 5 исторических разборов по ГОСТ/ЕТП/ГТП/поручениям/ЭДО (`gost-3-1119-83-komplektnost-dokumentov-etp.md`, `gtp-vid-proizvodstva-gibka-naimenovanie.md`, `instruktsii-ips-tehnolog-edo-soglasovanie-kd.md`, `poruchenie-kantselyarskiy-dokument.md`, `technologist-etp-example.md`). Приоритет ниже, чем у `from-helpdesk/` и `manuals/`. UUID-экспорты чатов исключены из `grep`. | `from-perplexity/*.md` |
