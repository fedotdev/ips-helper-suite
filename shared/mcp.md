# Общие правила IPS-MCP (v0.2.0 / v0.3.0)

Единый источник правды по подключению и контракту IPS-MCP для всех скиллов сьюта.

## Имена инструментов и Code Mode

- Ключ MCP-сервера в `opencode.json` — `"intermech-plm"` (на старых установках мог использоваться `"ips"`). Базовые имена инструментов имеют префикс `ips_*`. В клиенте может добавляться префикс сервера (в Code Mode `execute` — `tools["intermech-plm"].ips_*`; для совместимости со старыми установками используйте `const ips = tools["intermech-plm"] ?? tools.ips;`); сверяйтесь со списком инструментов клиента.
- Для типового read-only обхода в OpenCode Code Mode (`execute`) используйте готовые JS-рецепты из `recipes/`:
  - `recipes/ips-read-object` — карточка и атрибуты объекта;
  - `recipes/ips-read-composition` — состав объекта с пагинацией;
  - `recipes/ips-read-etp` — чтение ЕТП/маршрута.

## Read-only инструменты (доступны всегда)

- **Сессия и роли:** `ips_get_current_user`, `ips_get_server_version`, `ips_set_role` (`techno` = `IPS_ROLE_TECHNO_ID`, `prog` = `IPS_ROLE_PROG_ID`). Роль общая на процесс MCP: технолог в начале сессии ставит `techno`, программист перед записью — `prog`; проверка через `ips_get_current_user` (`roleVersionId`).
- **Поиск и чтение объектов/связей:** `ips_search_objects` (поиск одного типа по равенству атрибута, `record_count` 1..1000, до 100 атрибутов), `ips_get_object`, `ips_get_object_attributes`, `ips_get_composition`, `ips_get_composition_filtered`, `ips_get_composition_tree`, `ips_get_relation`, `ips_get_relation_attributes`.
- **Метаданные и кэш:** `ips_get_object_type`, `ips_get_attribute_type` (включая `possibleValues`), `ips_get_relation_type`, `ips_get_lifecycle`, `ips_clear_metadata_cache`.
- **Swagger-метадиспетчер (v0.3.0, read-only):**
  - `ips_api_search` — поиск операций по каталогу IPS Web API (`query`, `tag`, `method`, `access`, пагинация);
  - `ips_api_describe` — полная карточка операции (путь, параметры, схемы, `access`, `binary_response`);
  - `ips_api_call` — выполнение только `read`-операций каталога. Для бинарных/файловых ответов (например, `Files`, `Briefcase`, `Bridge`) передавайте `save_to` (относительный путь внутри `IPS_DOWNLOAD_DIR`, лимит `IPS_MAX_DOWNLOAD_MB`, по умолчанию 50 МБ, атомарная запись без перезаписи без `overwrite: true`).

### Кэш метаданных (`metadata_cache.db`)

- Локальный SQLite-кэш `metadata_cache.db` наполняется лениво через IPS Web API с ключом `base_url` и TTL `IPS_CACHE_TTL_HOURS` (по умолчанию 24 ч; при `IPS_CACHE_DB=""` работает в `:memory:`).
- Сброс кэша для текущего `base_url`: `ips_clear_metadata_cache` (`kind`: `all` | `object_types` | `attribute_types` | `relation_types` | `lifecycle_steps`) или CLI `ips-mcp clear-cache`.
- Допустимые значения атрибутов (`possibleValues`) в кэше не хранятся — читайте их через `ips_get_attribute_type`.

### Лимиты и пагинация

- `ips_get_composition_tree`: `max_depth` 1..20 (по умолчанию 3), `max_nodes` 1..5000 (по умолчанию 500); `ftObjectLink` разворачивается до 10 ссылок.
- Для списков используйте пагинацию (`page`, `page_size` 1..1000) до исчерпания страниц.
- Для технолога по умолчанию — не более 25 вызовов MCP на запрос; после каждых 10 вызовов показывайте промежуточный результат. Другие скиллы наследуют это правило при обходе состава.
- Результаты ограничены правами сервисного аккаунта и его текущей ролью.

## Запись (опционально, `IPS_ENABLE_WRITE=true`)

По умолчанию сервер работает строго в режиме чтения (`IPS_ENABLE_WRITE=false`). При включении `IPS_ENABLE_WRITE=true` регистрируются двухфазные инструменты `prepare → commit` с одноразовым `request_id`:

- **Специализированные пары (без delete):**
  - `ips_prepare_update_attribute` → `ips_commit_update_attribute`
  - `ips_prepare_create_object` → `ips_commit_create_object` (поддерживает `prototype_id`)
  - `ips_prepare_create_relation` → `ips_commit_create_relation`
  - `ips_prepare_checkout_object` → `ips_commit_checkout_object`
  - `ips_prepare_finish_checkout` → `ips_commit_finish_checkout` (`checkin` / `cancel`)
- **Swagger-метадиспетчер записи (v0.3.0):**
  - `ips_api_prepare` → `ips_api_commit` — любые `write`-операции каталога (в preview помечается `risk`: `normal` / `destructive` / `security`; эндпоинты `Auth`/`Sso` и `multipart/form-data` загрузки файлов остаются `blocked`).

Правила записи:
- `ips-technologist` безусловно работает только на чтение и никогда не вызывает write-инструменты, даже после подтверждения пользователя.
- Остальные скиллы перед `commit` обязаны выполнить `prepare`, показать пользователю операции, объекты, атрибуты, риски и изменения и получить явное подтверждение.
- На `commit` нет автоповторов. При исходе `unknown` или `partial_unknown` не повторяйте вызов вслепую — перечитайте фактическое состояние read-only инструментами.
- Для Workflow: проверяйте доступность файловых/экспортных эндпоинтов через `ips_api_search` (`Files`, `Briefcase`, `Bridge`) и скачивайте через `ips_api_call` с `save_to`; JSON-карточка объекта не является IWF-экспортом.

## DEBUG MODE и повторное использование опыта

- Локальные кейсы IPS-MCP хранятся в `<IPS-MCP>/debug/cases/*.md`. Инструкция и границы достоверности — `references/from-ips-mcp/README.md`, разобранные выводы — `references/from-ips-mcp/cases-2026-11.md`. Перед исследованием ищите подходящий кейс и проверяйте базу, версию IPS, роль и подтверждающие ответы.
- Уже подтверждено на 9.0.4.11310: пустой `composition` не доказывает отсутствие узлов схемы — ищите через `ips_search_objects` по атрибуту 1306 «Процесс»; `readOnly=true` не запрещает запись через двухфазный commit; первый HTTP 401 — цикл аутентификации, не отказ в правах; связь type=1006 (ЕТП→ГТП) создаётся только через `POST /core/api/relations`, `includeInComposition` её не поддерживает; `CreateByPrototype` принимает `objectID` прототипа, не version id.
- Флаг `IPS_DEBUG_MODE: true` в `<IPS-MCP>/config.json` включает журнал после перезапуска MCP. В ответах появляются `DEBUG evidence_call_id`, в списке инструментов — `ips_save_debug_case`. Бинарные ответы с `save_to` пишутся в журнал только метаданными (`saved_path`, `size_bytes`, `content_type`, `sha256`).
- После успешной или неудачной задачи с новыми находками сравните их с документацией сьюта и кейсами. Сохраните через `ips_save_debug_case` задачу, шаги, ошибки, новые факты, вывод, применимость и ID фактических вызовов. Итог выбирайте честно: `success`, `failure`, `partial` или `unknown`.
- Preview подтверждает только подготовку. `ips_save_debug_case` сохраняет локальный Markdown, не меняет данные IPS и не требует переключения роли или `IPS_ENABLE_WRITE`. Подробные сессии остаются в `<IPS-MCP>/debug/sessions/*.jsonl`.

## Локальная копия IPS-MCP

- При анализе интеграции IPS через MCP используйте репозиторий https://github.com/fedotdev/IPS-MCP.
- Если локальной копии нет, скачайте репозиторий в рабочую папку при наличии доступа к терминалу и сети; если копия есть, проверьте локальные изменения перед обновлением.
- Сначала прочитайте инструкции репозитория, затем документацию, исходники и тесты. Если нужных инструментов нет, сообщите об этом ограничении.
