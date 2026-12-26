use eframe::egui;
use crate::scene::{Scene, Entity, Component};
use crate::viewport::Viewport;

pub struct Editor {
    scene: Scene,
    viewport: Viewport,
    selected_entity: Option<usize>,
    console_log: Vec<String>,
    is_playing: bool,
    show_hierarchy: bool,
    show_inspector: bool,
    show_console: bool,
    project_path: Option<String>,
}

impl Editor {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        log::info!("Editor initialized");

        Self {
            scene: Scene::new("Main Scene"),
            viewport: Viewport::new(),
            selected_entity: None,
            console_log: vec!["[Dviglo] Editor started".to_string()],
            is_playing: false,
            show_hierarchy: true,
            show_inspector: true,
            show_console: true,
            project_path: None,
        }
    }

    fn log(&mut self, msg: &str) {
        self.console_log.push(msg.to_string());
        if self.console_log.len() > 1000 {
            self.console_log.remove(0);
        }
    }
}

impl eframe::App for Editor {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        // Top menu bar
        egui::TopBottomPanel::top("menu_bar").show(ctx, |ui| {
            egui::menu::bar(ui, |ui| {
                ui.menu_button("File", |ui| {
                    if ui.button("New Scene").clicked() {
                        self.scene = Scene::new("Untitled");
                        self.selected_entity = None;
                        self.log("New scene created");
                        ui.close_menu();
                    }
                    if ui.button("Save Scene").clicked() {
                        self.log("Scene saved");
                        ui.close_menu();
                    }
                    if ui.button("Open Scene").clicked() {
                        self.log("Open scene dialog...");
                        ui.close_menu();
                    }
                });

                ui.menu_button("View", |ui| {
                    ui.checkbox(&mut self.show_hierarchy, "Hierarchy");
                    ui.checkbox(&mut self.show_inspector, "Inspector");
                    ui.checkbox(&mut self.show_console, "Console");
                });

                ui.menu_button("Game", |ui| {
                    if ui.button(if self.is_playing { "⏸ Pause" } else { "▶ Play" }).clicked() {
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

                ui.menu_button("Help", |ui| {
                    if ui.button("About").clicked() {
                        self.log("Dviglo Editor v0.1.0");
                        ui.close_menu();
                    }
                });
            });
        });

        // Left panel - Hierarchy
        if self.show_hierarchy {
            egui::SidePanel::left("hierarchy")
                .default_width(250.0)
                .show(ctx, |ui| {
                    ui.heading("Hierarchy");
                    ui.separator();

                    for (i, entity) in self.scene.entities.iter().enumerate() {
                        let selected = self.selected_entity == Some(i);
                        let response = ui.selectable_label(selected, &entity.name);

                        if response.clicked() {
                            self.selected_entity = Some(i);
                        }

                        response.context_menu(|ui| {
                            if ui.button("Delete").clicked() {
                                self.scene.entities.remove(i);
                                self.selected_entity = None;
                                ui.close_menu();
                            }
                            if ui.button("Rename").clicked() {
                                // TODO: rename dialog
                                ui.close_menu();
                            }
                        });
                    }

                    ui.add_space(8.0);
                    if ui.button("+ Add Entity").clicked() {
                        self.scene.add_entity(Entity::new("New Entity"));
                        self.log("Entity added");
                    }
                });
        }

        // Right panel - Inspector
        if self.show_inspector {
            egui::SidePanel::right("inspector")
                .default_width(320.0)
                .show(ctx, |ui| {
                    ui.heading("Inspector");
                    ui.separator();

                    if let Some(idx) = self.selected_entity {
                        if let Some(entity) = self.scene.entities.get_mut(idx) {
                            ui.label("Name:");
                            ui.text_edit_singleline(&mut entity.name);

                            ui.add_space(8.0);
                            ui.label("Transform");
                            ui.separator();

                            ui.label("Position");
                            ui.add(egui::DragValue::new(&mut entity.position.x).prefix("X: "));
                            ui.add(egui::DragValue::new(&mut entity.position.y).prefix("Y: "));
                            ui.add(egui::DragValue::new(&mut entity.position.z).prefix("Z: "));

                            ui.add_space(8.0);
                            ui.label("Rotation");
                            ui.add(egui::DragValue::new(&mut entity.rotation.x).prefix("X: "));
                            ui.add(egui::DragValue::new(&mut entity.rotation.y).prefix("Y: "));
                            ui.add(egui::DragValue::new(&mut entity.rotation.z).prefix("Z: "));

                            ui.add_space(8.0);
                            ui.label("Scale");
                            ui.add(egui::DragValue::new(&mut entity.scale.x).prefix("X: "));
                            ui.add(egui::DragValue::new(&mut entity.scale.y).prefix("Y: "));
                            ui.add(egui::DragValue::new(&mut entity.scale.z).prefix("Z: "));

                            ui.add_space(8.0);
                            ui.label("Components");
                            ui.separator();

                            for comp in &entity.components {
                                ui.label(format!("• {}", comp.name));
                            }

                            ui.add_space(8.0);
                            if ui.button("+ Add Component").clicked() {
                                // TODO: component picker
                                self.log("Add component dialog...");
                            }
                        }
                    } else {
                        ui.label("Select an entity to inspect");
                    }
                });
        }

        // Bottom panel - Console
        if self.show_console {
            egui::TopBottomPanel::bottom("console")
                .default_height(200.0)
                .show(ctx, |ui| {
                    ui.heading("Console");
                    ui.separator();

                    let text_height = egui::TextStyle::Body.resolve(&ui.style()).size;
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

        // Center - Viewport
        egui::CentralPanel::default().show(ctx, |ui| {
            self.viewport.draw(ui, &self.scene);
        });

        // Update
        ctx.request_repaint();
    }
}
