use eframe::egui;
use std::path::PathBuf;
use crate::scene::{Scene, Entity};
use crate::viewport::Viewport;
use crate::script_editor::ScriptEditor;
use crate::blueprint::BlueprintEditor;

#[derive(Debug, Clone, Copy)]
enum HierarchyAction {
    Duplicate,
    Delete,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum EditorTab {
    Scene,
    Script,
    Blueprint,
    Build,
}

pub struct Editor {
    scene: Scene,
    viewport: Viewport,
    script_editor: ScriptEditor,
    blueprint_editor: BlueprintEditor,

    selected_entity: Option<usize>,
    selected_tab: EditorTab,

    console_log: Vec<String>,
    is_playing: bool,

    show_hierarchy: bool,
    show_inspector: bool,
    show_console: bool,
    show_assets: bool,

    project_path: Option<PathBuf>,
    project_name: String,

    dirty: bool,
}

impl Editor {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        log::info!("Editor initialized");

        Self {
            scene: Scene::new("Main Scene"),
            viewport: Viewport::new(),
            script_editor: ScriptEditor::new(),
            blueprint_editor: BlueprintEditor::new(),

            selected_entity: None,
            selected_tab: EditorTab::Scene,

            console_log: vec![
                "[Dviglo] Editor v0.2.0".to_string(),
                "[Dviglo] Ready".to_string(),
            ],
            is_playing: false,

            show_hierarchy: true,
            show_inspector: true,
            show_console: true,
            show_assets: true,

            project_path: None,
            project_name: "Untitled Project".to_string(),

            dirty: false,
        }
    }

    pub fn log(&mut self, msg: &str) {
        let time = chrono_time();
        self.console_log.push(format!("[{}] {}", time, msg));
        if self.console_log.len() > 1000 {
            self.console_log.remove(0);
        }
        self.log_to_console(&format!("[{}] {}", time, msg));
    }

    fn log_to_console(&self, msg: &str) {
        println!("{}", msg);
    }

    fn new_scene(&mut self) {
        self.scene = Scene::new("Main Scene");
        self.selected_entity = None;
        self.dirty = true;
        self.log("New scene created");
    }

    fn add_entity(&mut self) {
        let name = format!("Entity {}", self.scene.entities.len() + 1);
        self.scene.add_entity(Entity::new(&name));
        self.selected_entity = Some(self.scene.entities.len() - 1);
        self.dirty = true;
        self.log(&format!("Added entity: {}", name));
    }

    fn delete_selected(&mut self) {
        if let Some(idx) = self.selected_entity {
            let name = self.scene.entities[idx].name.clone();
            self.scene.remove_entity(idx);
            self.selected_entity = None;
            self.dirty = true;
            self.log(&format!("Deleted entity: {}", name));
        }
    }

    fn save_scene(&mut self) {
        if let Some(path) = self.project_path.clone() {
            let scene_path = path.join("scene.json");
            match serde_json::to_string_pretty(&self.scene) {
                Ok(json) => match std::fs::write(&scene_path, json) {
                    Ok(()) => {
                        self.dirty = false;
                        self.log(&format!("Scene saved: {}", scene_path.display()));
                    }
                    Err(e) => self.log(&format!("Save error: {}", e)),
                },
                Err(e) => self.log(&format!("Serialize error: {}", e)),
            }
        } else {
            self.log("No project path set");
        }
    }

    fn load_scene(&mut self, path: &PathBuf) {
        match std::fs::read_to_string(path) {
            Ok(json) => {
                match serde_json::from_str::<Scene>(&json) {
                    Ok(scene) => {
                        self.scene = scene;
                        self.selected_entity = None;
                        self.log(&format!("Scene loaded: {}", path.display()));
                    }
                    Err(e) => self.log(&format!("Parse error: {}", e)),
                }
            }
            Err(e) => self.log(&format!("Read error: {}", e)),
        }
    }

    fn export_build(&mut self, platform: &str) {
        self.log(&format!("Building for {}...", platform));
        self.log("Export started...");
        // TODO: real export
        self.log(&format!("Build for {} completed", platform));
    }
}

fn chrono_time() -> String {
    use std::time::SystemTime;
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default();
    let secs = now.as_secs();
    format!("{:02}:{:02}:{:02}", (secs / 3600) % 24, (secs / 60) % 60, secs % 60)
}

impl eframe::App for Editor {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        // === MENU BAR ===
        egui::TopBottomPanel::top("menu_bar").show(ctx, |ui| {
            egui::menu::bar(ui, |ui| {
                // File
                ui.menu_button("File", |ui| {
                    if ui.button("New Project").clicked() {
                        self.new_scene();
                        ui.close_menu();
                    }
                    ui.separator();
                    if ui.button("Save").clicked() {
                        self.save_scene();
                        ui.close_menu();
                    }
                    if ui.button("Load").clicked() {
                        self.log("Load dialog...");
                        ui.close_menu();
                    }
                    ui.separator();
                    if ui.button("Exit").clicked() {
                        std::process::exit(0);
                    }
                });

                // Edit
                ui.menu_button("Edit", |ui| {
                    if ui.button("Undo").clicked() {
                        self.log("Undo");
                        ui.close_menu();
                    }
                    if ui.button("Redo").clicked() {
                        self.log("Redo");
                        ui.close_menu();
                    }
                    ui.separator();
                    if ui.button("Delete Selected").clicked() {
                        self.delete_selected();
                        ui.close_menu();
                    }
                });

                // View
                ui.menu_button("View", |ui| {
                    ui.checkbox(&mut self.show_hierarchy, "Hierarchy");
                    ui.checkbox(&mut self.show_inspector, "Inspector");
                    ui.checkbox(&mut self.show_assets, "Assets");
                    ui.checkbox(&mut self.show_console, "Console");
                });

                // Game
                ui.menu_button("Game", |ui| {
                    let play_text = if self.is_playing { "⏸ Pause" } else { "▶ Play" };
                    if ui.button(play_text).clicked() {
                        self.is_playing = !self.is_playing;
                        self.log(if self.is_playing { "Playing..." } else { "Paused" });
                        ui.close_menu();
                    }
                    if ui.button("⏹ Stop").clicked() {
                        self.is_playing = false;
                        self.log("Stopped");
                        ui.close_menu();
                    }
                });

                // Build
                ui.menu_button("Build", |ui| {
                    if ui.button("Windows").clicked() {
                        self.export_build("Windows");
                        ui.close_menu();
                    }
                    if ui.button("Linux").clicked() {
                        self.export_build("Linux");
                        ui.close_menu();
                    }
                    if ui.button("macOS").clicked() {
                        self.export_build("macOS");
                        ui.close_menu();
                    }
                    ui.separator();
                    if ui.button("Web").clicked() {
                        self.export_build("Web");
                        ui.close_menu();
                    }
                    if ui.button("Android").clicked() {
                        self.export_build("Android");
                        ui.close_menu();
                    }
                });

                // Help
                ui.menu_button("Help", |ui| {
                    if ui.button("About").clicked() {
                        self.log("Dviglo Editor v0.2.0 - Rust + egui");
                        ui.close_menu();
                    }
                });

                ui.add_space(20.0);

                // Project name
                ui.label(format!("📁 {}", self.project_name));

                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if self.dirty {
                        ui.label("● Modified");
                    } else {
                        ui.label("✓ Saved");
                    }

                    // Play button
                    let play_btn = if self.is_playing {
                        ui.button("⏸ Pause")
                    } else {
                        ui.button("▶ Play")
                    };

                    if play_btn.clicked() {
                        self.is_playing = !self.is_playing;
                        self.log(if self.is_playing { "Playing..." } else { "Paused" });
                    }
                });
            });
        });

        // === TAB BAR ===
        egui::TopBottomPanel::top("tab_bar").show(ctx, |ui| {
            ui.horizontal(|ui| {
                for (tab, label) in [
                    (EditorTab::Scene, "🎬 Scene"),
                    (EditorTab::Script, "📜 Script"),
                    (EditorTab::Blueprint, "🔵 Blueprint"),
                    (EditorTab::Build, "🔨 Build"),
                ] {
                    if ui.selectable_label(self.selected_tab == tab, label).clicked() {
                        self.selected_tab = tab;
                    }
                }
            });
        });

        // === LEFT PANEL - Hierarchy & Assets ===
        if self.show_hierarchy {
            egui::SidePanel::left("left_panel")
                .default_width(280.0)
                .show(ctx, |ui| {
                    // Hierarchy
                    ui.vertical(|ui| {
                        ui.heading("Hierarchy");
                        ui.separator();

                        let text_height = egui::TextStyle::Body.resolve(&ui.style()).size;
                        // Действия из контекстного меню откладываем, чтобы не менять список во время отрисовки
                        let mut pending: Option<(usize, HierarchyAction)> = None;
                        let count = self.scene.entities.len();
                        egui::ScrollArea::vertical()
                            .auto_shrink([false; 2])
                            .show_rows(ui, text_height, count, |ui, row_range| {
                                for i in row_range {
                                    let (name, visible) = {
                                        let e = &self.scene.entities[i];
                                        (e.name.clone(), e.visible)
                                    };
                                    let selected = self.selected_entity == Some(i);
                                    let icon = if visible { "👁" } else { "🚫" };
                                    let response = ui.selectable_label(
                                        selected,
                                        format!("{} {}", icon, name),
                                    );
                                    if response.clicked() {
                                        self.selected_entity = Some(i);
                                    }
                                    response.context_menu(|ui| {
                                        if ui.button("Duplicate").clicked() {
                                            pending = Some((i, HierarchyAction::Duplicate));
                                            ui.close_menu();
                                        }
                                        if ui.button("Delete").clicked() {
                                            pending = Some((i, HierarchyAction::Delete));
                                            ui.close_menu();
                                        }
                                    });
                                }
                            });
                        if let Some((i, action)) = pending {
                            match action {
                                HierarchyAction::Duplicate => {
                                    let copy = self.scene.entities[i].clone();
                                    let name = copy.name.clone();
                                    self.scene.entities.push(copy);
                                    self.dirty = true;
                                    self.log(&format!("Duplicated: {}", name));
                                }
                                HierarchyAction::Delete => {
                                    let name = self.scene.entities.remove(i).name;
                                    if self.selected_entity == Some(i) {
                                        self.selected_entity = None;
                                    }
                                    self.dirty = true;
                                    self.log(&format!("Deleted: {}", name));
                                }
                            }
                        }

                        ui.add_space(8.0);
                        if ui.button("+ Add Entity").clicked() {
                            self.add_entity();
                        }
                    });

                    ui.add_space(16.0);
                    ui.separator();

                    // Assets
                    if self.show_assets {
                        ui.heading("Assets");
                        ui.separator();
                        ui.label("📁 Models");
                        ui.label("📁 Textures");
                        ui.label("📁 Scripts");
                        ui.label("📁 Audio");
                        ui.label("📁 Materials");
                    }
                });
        }

        // === RIGHT PANEL - Inspector ===
        if self.show_inspector {
            egui::SidePanel::right("inspector")
                .default_width(340.0)
                .show(ctx, |ui| {
                    ui.heading("Inspector");
                    ui.separator();

                    let mut add_component_clicked = false;
                    if let Some(idx) = self.selected_entity {
                        if let Some(entity) = self.scene.entities.get_mut(idx) {
                            ui.label("Name:");
                            if ui.text_edit_singleline(&mut entity.name).changed() {
                                self.dirty = true;
                            }

                            ui.add_space(8.0);

                            // Transform
                            ui.collapsing("Transform", |ui| {
                                ui.label("Position");
                                ui.horizontal(|ui| {
                                    ui.label("X:");
                                    ui.add(egui::DragValue::new(&mut entity.position.x).speed(0.1));
                                    ui.label("Y:");
                                    ui.add(egui::DragValue::new(&mut entity.position.y).speed(0.1));
                                    ui.label("Z:");
                                    ui.add(egui::DragValue::new(&mut entity.position.z).speed(0.1));
                                });

                                ui.label("Rotation");
                                ui.horizontal(|ui| {
                                    ui.label("X:");
                                    ui.add(egui::DragValue::new(&mut entity.rotation.x).speed(1.0).suffix("°"));
                                    ui.label("Y:");
                                    ui.add(egui::DragValue::new(&mut entity.rotation.y).speed(1.0).suffix("°"));
                                    ui.label("Z:");
                                    ui.add(egui::DragValue::new(&mut entity.rotation.z).speed(1.0).suffix("°"));
                                });

                                ui.label("Scale");
                                ui.horizontal(|ui| {
                                    ui.label("X:");
                                    ui.add(egui::DragValue::new(&mut entity.scale.x).speed(0.1));
                                    ui.label("Y:");
                                    ui.add(egui::DragValue::new(&mut entity.scale.y).speed(0.1));
                                    ui.label("Z:");
                                    ui.add(egui::DragValue::new(&mut entity.scale.z).speed(0.1));
                                });
                            });

                            ui.add_space(8.0);

                            // Components
                            ui.collapsing("Components", |ui| {
                                for comp in &entity.components {
                                    ui.label(format!("• {}", comp.name));
                                }
                                ui.add_space(4.0);
                                if ui.button("+ Add Component").clicked() {
                                    // TODO: component picker
                                    add_component_clicked = true;
                                }
                            });

                            ui.add_space(8.0);

                            // Properties
                            ui.collapsing("Properties", |ui| {
                                ui.checkbox(&mut entity.active, "Active");
                                ui.checkbox(&mut entity.visible, "Visible");
                            });
                        }
                    } else {
                        ui.label("Select an entity to inspect");
                    }
                    if add_component_clicked {
                        self.log("Add component...");
                    }
                });
        }

        // === BOTTOM PANEL - Console ===
        if self.show_console {
            egui::TopBottomPanel::bottom("console")
                .default_height(180.0)
                .show(ctx, |ui| {
                    ui.horizontal(|ui| {
                        ui.heading("Console");
                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            if ui.button("Clear").clicked() {
                                self.console_log.clear();
                            }
                        });
                    });
                    ui.separator();

                    let text_height = egui::TextStyle::Monospace.resolve(&ui.style()).size;
                    egui::ScrollArea::vertical()
                        .auto_shrink([false; 2])
                        .stick_to_bottom(true)
                        .show_rows(ui, text_height, self.console_log.len(), |ui, row_range| {
                            for i in row_range {
                                ui.label(&self.console_log[i]);
                            }
                        });
                });
        }

        // === CENTER - Main Content ===
        egui::CentralPanel::default().show(ctx, |ui| {
            match self.selected_tab {
                EditorTab::Scene => {
                    self.viewport.draw(ui, &self.scene, self.is_playing);
                }
                EditorTab::Script => {
                    self.script_editor.draw(ui);
                }
                EditorTab::Blueprint => {
                    self.blueprint_editor.draw(ui);
                }
                EditorTab::Build => {
                    ui.heading("Build & Export");
                    ui.separator();
                    ui.add_space(16.0);

                    ui.label("Select platform:");
                    ui.add_space(8.0);

                    if ui.button("🪟 Windows (.exe)").clicked() {
                        self.export_build("Windows");
                    }
                    if ui.button("🐧 Linux (.AppImage)").clicked() {
                        self.export_build("Linux");
                    }
                    if ui.button("🍎 macOS (.dmg)").clicked() {
                        self.export_build("macOS");
                    }
                    if ui.button("🌐 Web (HTML5)").clicked() {
                        self.export_build("Web");
                    }
                    if ui.button("📱 Android (.apk)").clicked() {
                        self.export_build("Android");
                    }
                }
            }
        });

        ctx.request_repaint();
    }
}
