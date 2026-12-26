/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: PlayStation 4 (x64 (Jaguar))
 *
 * ВАЖНО: Для сборки необходим SDK от PlayStation 4.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
// #include <libpad.h>
// #include <libvideoout.h>

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 My First Game" << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Target: PlayStation 4" << std::endl;

    // === Init platform ===
    // PlayStation 4-specific initialization
    // auto renderer = Dviglo::Renderer::create("GNM");
    // auto input = Dviglo::Input::create("ps4");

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
