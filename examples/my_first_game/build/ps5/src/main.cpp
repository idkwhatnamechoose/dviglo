/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: PlayStation 5 (x64 (Zen 2))
 *
 * ВАЖНО: Для сборки необходим SDK от PlayStation 5.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <orbis/Pad.h>
// #include <orbis/VideoOut.h>
// #include <orchis/AudioOut.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: PlayStation 5" << std::endl;

    // === Init platform ===
    // PlayStation 5-specific initialization
    // auto renderer = Dviglo::Renderer::create("GNM");
    // auto input = Dviglo::Input::create("ps5");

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
