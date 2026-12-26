/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: Xbox 360 (PPC (Xenon))
 *
 * ВАЖНО: Для сборки необходим SDK от Xbox 360.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <xtl.h>
// #include <xboxmath.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: Xbox 360" << std::endl;

    // === Init platform ===
    // Xbox 360-specific initialization
    // auto renderer = Dviglo::Renderer::create("DirectX 9");
    // auto input = Dviglo::Input::create("xbox360");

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
