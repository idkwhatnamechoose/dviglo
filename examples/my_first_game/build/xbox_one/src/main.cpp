/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: Xbox One (x64 (Jaguar))
 *
 * ВАЖНО: Для сборки необходим SDK от Xbox One.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <xdk.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: Xbox One" << std::endl;

    // === Init platform ===
    // Xbox One-specific initialization
    // auto renderer = Dviglo::Renderer::create("DirectX 12");
    // auto input = Dviglo::Input::create("xbox_one");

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
