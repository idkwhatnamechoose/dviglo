/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: Nintendo Switch (ARM64 (Tegra X1))
 *
 * ВАЖНО: Для сборки необходим SDK от Nintendo Switch.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <switch.h>
// #include <EGL/egl.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: Nintendo Switch" << std::endl;

    // === Init platform ===
    // Nintendo Switch-specific initialization
    // auto renderer = Dviglo::Renderer::create("NVN");
    // auto input = Dviglo::Input::create("switch");

    // === Load game ===
    // auto scene = Dviglo::Scene::load("scene.json");
    // auto scripts = Dviglo::ScriptEngine::loadAll("scripts/");

    // === Main loop ===
    bool running = true;
    while (running) {
        // float dt = engine.getDeltaTime();
        // input.poll();
        // scene.update(dt);
        // renderer.render(scene);
    }

    // === Cleanup ===
    // renderer.shutdown();
    return 0;
}
