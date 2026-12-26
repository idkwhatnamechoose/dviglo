/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: PlayStation Vita (ARM (Cortex-A9))
 *
 * ВАЖНО: Для сборки необходим SDK от PlayStation Vita.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <vita2d.h>
// #include <psp2/ctrl.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: PlayStation Vita" << std::endl;

    // === Init platform ===
    // PlayStation Vita-specific initialization
    // auto renderer = Dviglo::Renderer::create("GXM");
    // auto input = Dviglo::Input::create("psvita");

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
