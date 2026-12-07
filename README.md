# Dviglo Studio

**Dviglo** — небольшой 2D-движок на C# с собственным редактором сцен. Проект состоит из настоящего .NET-ядра, JSON-lines runner и браузерной IDE с Canvas-рендерингом.

![Dviglo Studio](docs/preview.png)

## Возможности

- дерево сцены с иерархией, переименованием, блокировкой и видимостью;
- инспектор `Transform`, `Sprite2D`, `CharacterBody2D`, `StaticBody2D`, `Camera2D`, `Label2D`;
- перемещение, вращение и масштабирование объектов на холсте;
- сетка, привязка, масштаб, панорамирование и полноэкранный режим;
- физика CharacterBody2D, столкновения с платформами, гравитация и прыжок;
- C# поведения `PlayerController` и `Orbiter` с `[Export]`-параметрами;
- запуск, пауза и остановка сцены прямо в редакторе;
- консоль, просмотр вывода, сохранение в `localStorage`, импорт/экспорт `.dviglo.json`;
- импорт изображений и drag-and-drop ассетов на сцену;
- undo/redo, горячие клавиши, дублирование и удаление узлов.

## Быстрый старт

```bash
npm install
npm run dev
```

Откройте <http://localhost:5173>. В браузере уже будет демонстрационная сцена **Neon Meadow**.

### Запуск именно на C#

Ядро автоматически используется, если в системе установлен **.NET 8 SDK**:

```bash
dotnet --version
npm run dev
```

В строке состояния появится `C# runtime активен`. Можно также принудительно включить режим:

```bash
# Linux / macOS
DVIGLO_RUNTIME=csharp npm run dev

# PowerShell
$env:DVIGLO_RUNTIME="csharp"; npm run dev
```

Если .NET SDK недоступен, редактор честно переключается на `Web compatibility runtime`: интерфейс и симуляция продолжают работать, а в консоли выводится соответствующее предупреждение.

## Управление в игровом режиме

| Клавиши | Действие |
| --- | --- |
| `WASD` / стрелки | движение |
| `Space` / `W` / `↑` | прыжок |
| `F5` | запуск / пауза |
| `F6` | остановка |
| `Q` | выбор |
| `W` | перемещение в редакторе |
| `E` | вращение |
| `R` | масштаб |
| `H` | панорама |
| `G` | сетка |
| `Shift+G` | привязка |
| `F` | сбросить масштаб |
| `Ctrl+S` | сохранить |
| `Ctrl+Z` / `Ctrl+Shift+Z` | отменить / повторить |
| `Ctrl+D` | дублировать |
| `Delete` | удалить |

> В игровом режиме `W` отвечает за движение, а инструменты редактора отключаются.

## C# API

```csharp
using Dviglo.Engine.Runtime;
using Dviglo.Engine.Scene;
using Dviglo.Engine.Rendering;

var tree = new SceneTree();
tree.Load(NeonMeadowScene.Create());

var input = new InputState { Right = true };
RuntimeFrame frame = tree.Tick(input, 1f / 60f);

var renderer = new SvgRenderer(1280, 720);
renderer.Clear("#111d31");
foreach (var command in frame.Commands)
    renderer.Draw(command);

string svg = renderer.Finish();
```

`SceneTree` не зависит от браузера. Он обновляет физику и поведение, а затем возвращает список команд рендеринга. Canvas в редакторе и `SvgRenderer` consuming эти же команды.

### Добавление своего поведения

1. Создайте класс в `src/Dviglo.Engine/Scripts`, наследник `Behaviour2D`.
2. Добавьте параметры с атрибутом `[Export]`.
3. Реализуйте `Update(float delta)` или `PhysicsUpdate(float delta)`.
4. Подключите тип в `SceneTree` и укажите его имя в `ScriptData.Type` сцены.

Встроенные примеры: `PlayerController.cs` и `Orbiter.cs` в `src/Dviglo.Engine/Scripts/Behaviour2D.cs`.

Браузерный редактор синхронизирует `[Export]`-параметры со сценой. Динамическая компиляция произвольного C# в браузере не выполняется: для изменения логики нужно отредактировать исходник ядра и пересобрать решение.

## Сборка и проверка

```bash
# Web-редактор
npm run build
npm test

# .NET решение
dotnet build Dviglo.sln
dotnet run --project src/Dviglo.Runner/Dviglo.Runner.csproj
```

Runner использует JSON-lines протокол:

```json
{"id":1,"op":"load","session":"editor","scene":{"name":"Neon Meadow","width":1280,"height":720,"background":"#111d31","nodes":[]}}
{"id":2,"op":"tick","session":"editor","input":{"right":true,"jump":false},"delta":0.016}
{"id":3,"op":"reset","session":"editor"}
```

## Структура

```text
src/
  Dviglo.Engine/        # C# ядро: сцена, физика, скрипты, рендерер
  Dviglo.Runner/        # Консольный JSON-lines хост для редактора
  dviglo.ui/            # React + TypeScript редактор
shared/runtime.mjs      # Совместимый web-runtime с тем же API
server/                 # Vite plugin и автоматический выбор C#/web runtime
tests/                  # Тесты дерева сцены, физики и рендеринга
```

## Ограничения текущей версии

- это основа движка, а не замена Unity/Godot: нет пока аудио, тайлсетов, анимаций и визуального шейдерного графа;
- C#-скрипты компилируются вместе с `Dviglo.Engine`, а не hot-reload'ятся из браузера;
- встроенные процедурные ассеты поддерживаются обоими runtime; импортированные изображения отображаются Canvas-редактором.
