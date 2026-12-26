# My First Game — PlayStation 4 Build

## Требования
Требуется PS4 SDK 11.xxx + developer license от Sony

## Сборка
```bash
mkdir build && cd build
cmake ..
make -j$(nproc)
```

## Запуск
Загрузите .pkg через Debug Settings > Package Installer
