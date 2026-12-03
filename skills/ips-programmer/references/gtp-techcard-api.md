# Web API ГТП / МО / ЕТП и декомпиляция клиента TP Designer

Справочник для `ips-programmer`. Проверено на IPS 9.0.4 (сборка `9.0.4.11310`). Числовые ID — факты конкретной базы; в коде всегда сравнивайте по GUID через `MetaDataHelper`.

## Список ДСЕ группового ТП (ГТП) и маршруты обработки

Ключевой факт: **«список ДСЕ» группового техпроцесса реализуется не самими деталями, а единичными техпроцессами (ЕТП)**. Прямых деталей (тип `1052`) в составе ГТП нет.

Цепочка (все связи хранятся как состав, кроме последней):

```text
ДСЕ (1052) --1002--> Маршрут обработки (1037) --1002--> Единичный ТП (1237)
                                     ЕТП --1006--> ГТП (1270)
```

- Тип связи ГТП↔ЕТП — `1006` «Технологическая связь с элементом ГТП» (`cad005b8-306c-11d8-b4e9-00304f19f545`). В составе ГТП у элемента `relationType = 1006`; `defaultRelation` ГТП (`1002`) для этого **не** подходит.
- Порядок операций для каждой детали:
  1. создать МО (`1037`, caption-атрибут `9`, вид `"<обозначение> 1 МО"`) и ЕТП (`1237`, caption `"<обозначение> ... ЕТП [<обозначение ГТП>]"`); после `POST /objects` обязателен `POST /objects/{id}/commitCreation` — ответ create содержит `result.objectID`, commit — `result.objectId` (положительный финальный id);
  2. `POST /objects/{ДСЕ}/includeInComposition` c `[МО]` — ДСЕ→МО (1002);
  3. `POST /objects/{МО}/includeInComposition` c `[ЕТП]` — МО→ЕТП (1002);
  4. `POST /relations` `{relationType:1006, projVersionId:<wc>, partVersionId:<ЕТП objectID>}` — ЕТП→ГТП.

Особенности API (все подтверждены):

- `includeInComposition` всегда создаёт связь `defaultRelation` родителя (`1002`) и работает **без** checkout родителя — даже если ЖЦ детали (`«Выпущен»`) запрещает `checkOut`. Прямой `POST /relations` узла 1002 требует checkout и потому не нужен.
- Связь `1006` создаётся **только на взятой на редактирование версии ГТП**. После `POST /objects/{ГТП_objectID}/checkOut` рабочая копия имеет **отрицательный id** (`-<objectID>`) — его и надо передавать в `projVersionId`. Иначе ошибка «Для изменения объекта ... выполните команду 'Взять на редактирование'». Завершать `POST /objects/{wc}/checkIn`.
- В `CreateRelationDto` `projVersionId` = **objectID** родителя, `partVersionId` = **objectID** ребёнка; в ответе `partID` — version-id ребёнка (поле `id`, не `objectID`).
- Запись атрибута тоже идёт в рабочую копию: `POST /objects/{wc}/attributeValues`.
- Дубликаты: атрибут `9` «Обозначение» у МО **уникален** — повторная генерация `<обозначение> 1 МО` даёт 500 «неуникальное значение» (значит у детали уже есть МО, обычно из другого ГТП); для второго ГТП нумеруйте `2 МО` и т.п.

Чтобы МО отображался в дереве «Изделия» (а не только во вкладке «Состоит из»), у МО должен быть проставлен атрибут **`1298` «Маршрут обработки по умолчанию» = `"По умолчанию"`** (`ftString`, единственное `possibleValue`). Записывается через checkout→`attributeValues`→checkIn.

Штатной REST-операции «добавить ДСЕ в список ГТП» нет: автоматическое создание МО/ЕТП при добавлении в клиенте — это клиентский сценарий, воспроизводимый только набором этих примитивов.

## Создать новый ГТП по прототипу и наполнить списком ДСЕ

Проверено end-to-end. Порядок для «сделать ГТП N по образцу существующего ГТП»:

1. **Клон по прототипу** — `ips_prepare_create_object` с `prototype_id` = objectID образца (`POST /core/api/objects/CreateByPrototype` + `commitCreation`). Коммит возвращает `working_copy_id`, `object_id` и `related_object_ids`. По прототипу **копируются атрибуты и состав** (например цехозаходы типа `1110` подтягиваются автоматически — отдельно создавать не нужно). Появляется служебный атрибут `17917` «ссылка на прототип».
2. **Поправить атрибуты** — `checkOut` нового ГТП → запись на рабочую копию (`POST /objects/{wc}/attributeValues`). Для ГТП менять минимум:
   - `9` Обозначение — `"РБФТ.<децимал> ГТП N"`;
   - `14824` Номер комплекта ТД (`NКТД`) — `"РБФТ.<децимал>"`;
   - `18054` Номер МК/КТП/КТТП (**уникален по типу**) — `"РБФТ.<код>.NNNNN"`;
   - `18061` Номер ВТД/ВТП/ВТО — по аналогии;
   - `10` Наименование (например «Гибка»).
   Рабочую копию **не чекинить** до пункта 3 — связь `1006` делается на ней.
3. **Добавить ДСЕ** — для каждой детали повторить пункт «Порядок операций» выше, передавая `projVersionId = <wc нового ГТП>` (отрицательный) в связь `1006`. Атрибут `1298` на МО не забыть. Затем `checkIn` рабочей копии ГТП.

Атрибуты ГТП (тип `1270`) в этой базе: `1065` Вид производства, `1126`/`1127` Разработал/Проверил, `4579` Единица нормирования, `14819` Код организации, `18071` Ссылка на организацию, `18969` Нормоконтролёр, `18970` Степень детализации КТД. Состав ГТП = цехозаходы (`1110`) + ЕТП (`1237`, связь `1006`).

## Декомпиляция клиента TP Designer (источник логики МО/ЕТП)

Клиентский плагин оформлен в `Intermech.TechCard.Client.dll`, константы — в `Intermech.Interfaces.TechCard.dll` (`Intermech.Interfaces.TechCard.TechCardConsts`).
Декомпилятор: .NET SDK 6 + `ilspycmd` 8.2.0.7535 (`%USERPROFILE%\.dotnet\tools\ilspycmd.exe`; версия 11.1.0 требует net10 и на net6 не встаёт). Вложенные типы — через `+`:
`ilspycmd <dll> -t "Intermech.Interfaces.TechCard.TechCardConsts+ObjectTypes"`.
`ProtectionKey` — рантайм-защита, декомпиляции не мешает.

**Вне клиента плагин не вызвать.** `ProcRouteCommandProvider` требует `TechCardProtectionKey` (иначе `TechCard`-`ProtectionException`), а сервис живёт в процессе навигатора через `ApplicationServices.Container`/`SessionKeeper`. Декомпиляция даёт **знание**, а не точку входа: логика воспроизводится обычными серверными примитивами (create + relation + attr + autoselection).

### Точные константы `TechCardConsts` (для воспроизведения через Web API)

| Символ | GUID | Локальный ID |
|---|---|---|
| `ObjectTypes.ProcRoutingGUID` (МО) | `cad0016f-306c-11d8-b4e9-00304f19f545` | `1037` |
| `ObjectTypes.ProcRoutingEntryGUID` (ЕТП/элемент маршрута) | `cadd9bbb-306c-11d8-b4e9-00304f19f545` | `1237` |
| `ObjectTypes.TechProcGroupGUID` (ГТП) | `cad00186-306c-11d8-b4e9-00304f19f545` | `1270` |
| `ObjectTypes.TechProcEdinGUID` (ЕТП) | `cad00187-306c-11d8-b4e9-00304f19f545` | — |
| `RelTypes.TechRelationGuid` (=1002) | `cad0019f-306c-11d8-b4e9-00304f19f545` | `1002` |
| `RelTypes.TechLinkGTPObjRelationGuid` (=1006) | `cad005b8-306c-11d8-b4e9-00304f19f545` | `1006` |
| `RelTypes.TechRouteRelationGuid` (=1005) | `cad005b0-306c-11d8-b4e9-00304f19f545` | `1005` |
| `AttributeTypes.ProcRouteDefaultAttrGuid` (1298 «По умолчанию») | `cad005b9-306c-11d8-b4e9-00304f19f545` | `1298` |
| `AttributeTypes.ProductionObjectUIDAttrGuid` | `cadd9bcc-306c-11d8-b4e9-00304f19f545` | — |
| `AttributeTypes.MemberOfExitAssemblyAttrGUID` | `cadd9bca-306c-11d8-b4e9-00304f19f545` | — |
| `AttributeTypes.MemberOfAssemblyObjectAttrGUID` | `cadd9c2a-306c-11d8-b4e9-00304f19f545` | — |
| `AttributeTypes.MemberOfAssemblyCopyAttrGUID` | `cadd9bc9-306c-11d8-b4e9-00304f19f545` | — |

ID в рантайме получаются из GUID через `MetaDataHelper.GetObjectTypeID/GetRelationTypeID/GetAttributeTypeID` — в коде всегда сравнивайте по GUID, не по числам.

### Логика `ProcRouteHelper` (маршрут обработки детали)

- `GetDefaultProcRouteForArticles` / `...ForArticle` — для деталей ищет МО типа `ProcRoutingID` по связи `TechRelationID` (1002). Если нет и `createIfNotFound = true`: создаёт МО, классифицирует, ставит `ProcRouteDefaultAttrID` (=`1298` = `"По умолчанию"`), связывает деталь→МО связью `TechRelationID`, `CommitCreation`.
- Поиск МО: условие `ProcRouteDefaultAttrID NotEmpty` по подтипам `ObjectTypes.ProcRoutingID`, затем `GetChildSostavData` по связи `TechRelationID`.

### Логика `ProcRouteEntryHelper.CreateProcRouteEntry` (создание ЕТП/элемента маршрута)

1. проверка применимости `MetaDataHelper.GetApplicability(деталь.ObjTypeID, ProcRoutingEntryID, TechRelationID)`;
2. создание объекта типа `ProcRoutingEntryID`;
3. атрибуты: `MemberOfExitAssemblyAttrGuid`, `MemberOfAssemblyObjectAttrGuid`, `ProductionObjectUIDAttrGuid` (последний читается с детали через `GetObjectAttributeValueByGuid`);
4. связь деталь→ЕТП типом `TechRelationID`; `CommitCreation`.

### Классификация (`TechCardClientClassifyObjectHelper.ClassifyObject`)

Тонкая обёртка. Реальная работа — в **серверном** `ITechCardClassifyObjectService` (`ServiceUtils.GetService<ITechCardClassifyObjectService>(session)`), при желании асинхронно через Expert-задачу. Через Web API напрямую не дергается — только имитация примитивами.

Артефакты декомпиляции: `references/techcard-decompiled/` (`TechCardConsts.*`, `ProcRouteHelper`, `ProcRouteEntryHelper`, оба `ClassifyObject*`).
