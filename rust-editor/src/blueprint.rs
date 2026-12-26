use eframe::egui;

pub struct BlueprintEditor {
    nodes: Vec<BlueprintNode>,
    connections: Vec<Connection>,
    selected_node: Option<usize>,
    next_id: usize,
}

#[derive(Debug, Clone)]
pub struct BlueprintNode {
    pub id: usize,
    pub name: String,
    pub position: egui::Pos2,
    pub inputs: Vec<String>,
    pub outputs: Vec<String>,
    pub node_type: NodeType,
}

#[derive(Debug, Clone, PartialEq)]
pub enum NodeType {
    Event,
    Function,
    Variable,
    Condition,
}

#[derive(Debug, Clone)]
pub struct Connection {
    pub from_node: usize,
    pub from_port: usize,
    pub to_node: usize,
    pub to_port: usize,
}

impl BlueprintEditor {
    pub fn new() -> Self {
        let mut editor = Self {
            nodes: Vec::new(),
            connections: Vec::new(),
            selected_node: None,
            next_id: 0,
        };

        // Default nodes
        let id0 = editor.next_id();
        editor.add_node(BlueprintNode {
            id: id0,
            name: "On Start".to_string(),
            position: egui::Pos2::new(100.0, 100.0),
            inputs: vec![],
            outputs: vec!["Exec".to_string()],
            node_type: NodeType::Event,
        });

        let id1 = editor.next_id();
        editor.add_node(BlueprintNode {
            id: id1,
            name: "Move Forward".to_string(),
            position: egui::Pos2::new(300.0, 100.0),
            inputs: vec!["Exec".to_string(), "Speed".to_string()],
            outputs: vec!["Exec".to_string()],
            node_type: NodeType::Function,
        });

        editor
    }

    fn next_id(&mut self) -> usize {
        let id = self.next_id;
        self.next_id += 1;
        id
    }

    fn add_node(&mut self, node: BlueprintNode) {
        self.nodes.push(node);
    }

    pub fn draw(&mut self, ui: &mut egui::Ui) {
        ui.heading("Blueprint Visual Editor");
        ui.separator();

        // Toolbar
        ui.horizontal(|ui| {
            if ui.button("+ Add Node").clicked() {
                let new_id = self.next_id();
                self.add_node(BlueprintNode {
                    id: new_id,
                    name: "New Node".to_string(),
                    position: egui::Pos2::new(200.0, 200.0),
                    inputs: vec!["Exec".to_string()],
                    outputs: vec!["Exec".to_string()],
                    node_type: NodeType::Function,
                });
            }

            if ui.button("🗑 Clear").clicked() {
                self.nodes.clear();
                self.connections.clear();
            }

            ui.label(format!("Nodes: {} | Connections: {}", self.nodes.len(), self.connections.len()));
        });

        ui.add_space(8.0);

        // Canvas
        let (rect, response) = ui.allocate_exact_size(
            ui.available_size(),
            egui::Sense::click_and_drag(),
        );

        // Background
        ui.painter().rect_filled(rect, 0.0, egui::Color32::from_rgb(15, 15, 30));

        // Grid
        let grid_spacing = 30.0;
        for x in (rect.min.x as i32 / grid_spacing as i32)..((rect.max.x as i32 / grid_spacing as i32) + 1) {
            let px = x as f32 * grid_spacing;
            ui.painter().line_segment(
                [egui::Pos2::new(px, rect.min.y), egui::Pos2::new(px, rect.max.y)],
                egui::Stroke::new(1.0, egui::Color32::from_gray(30)),
            );
        }
        for y in (rect.min.y as i32 / grid_spacing as i32)..((rect.max.y as i32 / grid_spacing as i32) + 1) {
            let py = y as f32 * grid_spacing;
            ui.painter().line_segment(
                [egui::Pos2::new(rect.min.x, py), egui::Pos2::new(rect.max.x, py)],
                egui::Stroke::new(1.0, egui::Color32::from_gray(30)),
            );
        }

        // Draw connections
        for conn in &self.connections {
            if let (Some(from), Some(to)) = (
                self.nodes.iter().find(|n| n.id == conn.from_node),
                self.nodes.iter().find(|n| n.id == conn.to_node),
            ) {
                let from_pos = from.position;
                let to_pos = to.position;

                let start = egui::Pos2::new(from_pos.x + 120.0, from_pos.y + 40.0);
                let end = egui::Pos2::new(to_pos.x, to_pos.y + 40.0);

                // Bezier curve
                let mid_x = (start.x + end.x) / 2.0;
                let points = vec![
                    start,
                    egui::Pos2::new(mid_x, start.y),
                    egui::Pos2::new(mid_x, end.y),
                    end,
                ];

                ui.painter().add(egui::epaint::CubicBezierShape::from_points_stroke(
                    [points[0], points[1], points[2], points[3]],
                    false,
                    egui::Color32::TRANSPARENT,
                    egui::Stroke::new(2.0, egui::Color32::from_rgb(100, 200, 255)),
                ));
            }
        }

        // Draw nodes
        for (i, node) in self.nodes.iter().enumerate() {
            let selected = self.selected_node == Some(i);
            let color = if selected {
                egui::Color32::from_rgb(80, 80, 120)
            } else {
                egui::Color32::from_rgb(40, 40, 60)
            };

            let node_rect = egui::Rect::from_min_size(node.position, egui::vec2(120.0, 60.0));

            // Shadow
            ui.painter().rect_filled(
                node_rect.translate(egui::vec2(2.0, 2.0)),
                4.0,
                egui::Color32::from_black_alpha(100),
            );

            // Node box
            ui.painter().rect_filled(node_rect, 4.0, color);
            ui.painter().rect_stroke(node_rect, 4.0, egui::Stroke::new(1.0, egui::Color32::from_gray(80)));
            let _ = i;

            // Title
            let title_pos = egui::Pos2::new(node.position.x + 60.0, node.position.y + 15.0);
            ui.painter().text(
                title_pos,
                egui::Align2::CENTER_CENTER,
                &node.name,
                egui::TextStyle::Small.resolve(&ui.style()),
                egui::Color32::WHITE,
            );

            // Inputs (left side)
            for (j, input) in node.inputs.iter().enumerate() {
                let port_pos = egui::Pos2::new(node.position.x, node.position.y + 30.0 + j as f32 * 20.0);
                ui.painter().circle_filled(port_pos, 6.0, egui::Color32::from_rgb(200, 100, 100));
            }

            // Outputs (right side)
            for (j, output) in node.outputs.iter().enumerate() {
                let port_pos = egui::Pos2::new(node.position.x + 120.0, node.position.y + 30.0 + j as f32 * 20.0);
                ui.painter().circle_filled(port_pos, 6.0, egui::Color32::from_rgb(100, 200, 100));
            }

            // Click detection
            if response.clicked() && node_rect.contains(response.interact_pointer_pos().unwrap_or_default()) {
                self.selected_node = Some(i);
            }
        }

        // Info
        ui.painter().text(
            egui::Pos2::new(rect.min.x + 10.0, rect.max.y - 10.0),
            egui::Align2::LEFT_BOTTOM,
            "Click to select | Drag to move (TODO)",
            egui::TextStyle::Small.resolve(&ui.style()),
            egui::Color32::from_gray(150),
        );
    }
}
