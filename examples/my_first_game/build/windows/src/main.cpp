/**
 * My First Game
 * Built with Dviglo Engine v0.1.0
 * Platform: Windows
 */

#include <iostream>
#include <string>
#include <chrono>

// Dviglo Engine headers
// #include "dviglo/engine.h"
// #include "dviglo/renderer.h"
// #include "dviglo/scene.h"
// #include "dviglo/input.h"
// #include "dviglo/audio.h"

struct GameConfig {
    std::string name = "My First Game";
    int width = 1920;
    int height = 1080;
    bool fullscreen = true;
    bool vsync = true;
};

int main(int argc, char* argv[]) {
    std::cout << "🔥 Starting My First Game..." << std::endl;
    std::cout << "   Dviglo Engine v0.1.0" << std::endl;
    std::cout << "   Platform: Windows" << std::endl;
    std::cout << "   Renderer: DirectX 12 + WebGL2" << std::endl;

    GameConfig config;

    // Initialize engine
    // Dviglo::Engine engine(config.width, config.height, config.name);
    // engine.init();
    // engine.loadScene("scene.json");

    // Main game loop
    auto lastTime = std::chrono::high_resolution_clock::now();
    bool running = true;

    while (running) {
        auto now = std::chrono::high_resolution_clock::now();
        float dt = std::chrono::duration<float>(now - lastTime).count();
        lastTime = now;

        // engine.update(dt);
        // engine.render();

        // Cap to ~60fps for now
        std::this_thread::sleep_for(std::chrono::milliseconds(16));
    }

    // engine.shutdown();
    std::cout << "Game ended." << std::endl;
    return 0;
}
