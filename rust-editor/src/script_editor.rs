use eframe::egui;

pub struct ScriptEditor {
    scripts: Vec<Script>,
    selected_script: Option<usize>,
    current_code: String,
}

#[derive(Debug, Clone)]
pub struct Script {
    pub name: String,
    pub code: String,
    pub language: ScriptLanguage,
}

#[derive(Debug, Clone, PartialEq)]
pub enum ScriptLanguage {
    DSScript,
    Rust,
    Blueprint,
}

impl ScriptEditor {
    pub fn new() -> Self {
        Self {
            scripts: vec![Script {
                name: "PlayerController.ds".to_string(),
                code: "// Dviglo DS Script\n\nentity Player {\n    var speed = 5.0\n    var health = 100\n\n    on_start() {\n        log(\"Player initialized\")\n    }\n\n    on_update(delta) {\n        if input_key(\"W\") {\n            move_forward(speed * delta)\n        }\n    }\n}".to_string(),
                language: ScriptLanguage::DSScript,
            }],
            selected_script: Some(0),
            current_code: String::new(),
        }
    }

    pub fn draw(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            // Script list
            ui.vertical(|ui| {
                ui.set_width(200.0);
                ui.heading("Scripts");
                ui.separator();

                for (i, script) in self.scripts.iter().enumerate() {
                    let selected = self.selected_script == Some(i);
                    let icon = match script.language {
                        ScriptLanguage::DSScript => "📜",
                        ScriptLanguage::Rust => "🦀",
                        ScriptLanguage::Blueprint => "🔵",
                    };

                    if ui.selectable_label(selected, format!("{} {}", icon, script.name)).clicked() {
                        self.selected_script = Some(i);
                        self.current_code = script.code.clone();
                    }
                }

                ui.add_space(8.0);
                if ui.button("+ New Script").clicked() {
                    self.scripts.push(Script {
                        name: format!("Script{}.ds", self.scripts.len() + 1),
                        code: "// New script\n".to_string(),
                        language: ScriptLanguage::DSScript,
                    });
                    self.selected_script = Some(self.scripts.len() - 1);
                    self.current_code = self.scripts.last().unwrap().code.clone();
                }
            });

            ui.add_space(16.0);

            // Code editor
            ui.vertical(|ui| {
                ui.heading("Code Editor");
                ui.separator();

                if let Some(idx) = self.selected_script {
                    if let Some(script) = self.scripts.get_mut(idx) {
                        ui.horizontal(|ui| {
                            ui.label("Name:");
                            ui.text_edit_singleline(&mut script.name);

                            ui.label("Language:");
                            let lang_str = match script.language {
                                ScriptLanguage::DSScript => "DS Script",
                                ScriptLanguage::Rust => "Rust",
                                ScriptLanguage::Blueprint => "Blueprint",
                            };
                            ui.label(lang_str);
                        });

                        ui.add_space(8.0);

                        // Code text area
                        egui::ScrollArea::both().show(ui, |ui| {
                            let mut code_edit = egui::TextEdit::multiline(&mut self.current_code)
                                .font(egui::TextStyle::Monospace)
                                .desired_width(f32::INFINITY)
                                .desired_rows(30);

                            if ui.add(code_edit).changed() {
                                script.code = self.current_code.clone();
                            }
                        });

                        ui.add_space(8.0);

                        // Buttons
                        ui.horizontal(|ui| {
                            if ui.button("▶ Run").clicked() {
                                // TODO: compile and run
                                println!("[Script] Running {}", script.name);
                            }
                            if ui.button("✓ Validate").clicked() {
                                // TODO: validate syntax
                                println!("[Script] Validating {}", script.name);
                            }
                            if ui.button("💾 Save").clicked() {
                                println!("[Script] Saved {}", script.name);
                            }
                        });
                    }
                } else {
                    ui.label("Select a script to edit");
                }
            });
        });
    }
}
