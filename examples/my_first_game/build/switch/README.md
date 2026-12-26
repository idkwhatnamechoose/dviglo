# My First Game — Nintendo Switch Build

## Требования
Официальный SDK или libnx (devkitA64) для homebrew NRO

## Сборка
```bash
mkdir build && cd build
cmake ..
make -j$(nproc)
```

## Запуск
Загрузите .nro через nxlink или Tinfoil
