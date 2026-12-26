use eframe::egui;
use std::process::Command;
use std::sync::mpsc::{channel, Receiver};

use crate::github_api::{self, GitHubRelease, GitHubRepo, GitHubUpdate};
use crate::project_manager::{self, ProjectInfo};

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

pub struct Hub {
    projects: Vec<ProjectInfo>,
    selected: Option<usize>,

    repo: Option<GitHubRepo>,
    releases: Vec<GitHubRelease>,
    rx: Receiver<GitHubUpdate>,
    loading: bool,

    show_create: bool,
    new_name: String,

    status: String,
}

impl Hub {
    pub fn new() -> Self {
        let (tx, rx) = channel();
        github_api::spawn_fetch(tx);

        Self {
            projects: project_manager::load_projects(),
            selected: None,
            repo: None,
            releases: Vec::new(),
            rx,
            loading: true,
            show_create: false,
            new_name: String::new(),
            status: "Загрузка данных с GitHub...".to_string(),
        }
    }

    fn poll_github(&mut self) {
        while let Ok(msg) = self.rx.try_recv() {
            match msg {
                GitHubUpdate::Repo(r) => self.repo = Some(r),
                GitHubUpdate::Releases(list) => {
                    self.releases = list;
                    self.loading = false;
                    self.status = "Данные GitHub обновлены".to_string();
                }
                GitHubUpdate::Error(e) => {
                    self.loading = false;
                    self.status = format!("Ошибка GitHub: {}", e);
                }
            }
        }
    }

    fn create_project(&mut self) {
        let name = self.new_name.trim().to_string();
        if name.is_empty() {
            self.status = "Введите имя проекта".to_string();
            return;
        }
        match project_manager::create_project(&name, CURRENT_VERSION) {
            Ok(info) => {
                self.projects.push(info);
                let _ = project_manager::save_projects(&self.projects);
                self.status = format!("Проект '{}' создан", name);
                self.new_name.clear();
                self.show_create = false;
            }
            Err(e) => self.status = e,
        }
    }

    fn open_project(&mut self, index: usize) {
        let Some(project) = self.projects.get(index).cloned() else {
            return;
        };
        // Редактор ищется рядом с хабом; путь к проекту передаётся аргументом.
        let editor = if cfg!(windows) { "dviglo-editor.exe" } else { "dviglo-editor" };
        match Command::new(editor).arg(&project.path).spawn() {
            Ok(_) => self.status = format!("Открыт проект {}", project.name),
            Err(e) => self.status = format!("Не удалось запустить редактор ({}): {}", editor, e),
        }
    }

    fn delete_project(&mut self, index: usize) {
        if index < self.projects.len() {
            let removed = self.projects.remove(index);
            let _ = project_manager::save_projects(&self.projects);
            if self.selected == Some(index) {
                self.selected = None;
            }
            // Файлы на диске не трогаем — только запись в списке хаба.
            self.status = format!("'{}' убран из списка (файлы на диске сохранены)", removed.name);
        }
    }
}

impl eframe::App for Hub {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll_github();

        egui::TopBottomPanel::top("top").show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.heading("Dviglo Hub");
                ui.add_space(16.0);
                if ui.button("Новый проект").clicked() {
                    self.show_create = true;
                }
                if ui.button("Папка проектов").clicked() {
                    let dir = project_manager::projects_dir();
                    let _ = std::fs::create_dir_all(&dir);
                    let _ = open_path(&dir.to_string_lossy());
                }
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(format!("v{}", CURRENT_VERSION));
                });
            });
        });

        egui::TopBottomPanel::bottom("status").show(ctx, |ui| {
            ui.label(&self.status);
        });

        egui::SidePanel::left("projects")
            .default_width(380.0)
            .show(ctx, |ui| {
                ui.heading("Проекты");
                ui.separator();
                if self.projects.is_empty() {
                    ui.label("Проектов пока нет. Нажмите «Новый проект».");
                }
                let mut open_idx = None;
                let mut delete_idx = None;
                for (i, p) in self.projects.iter().enumerate() {
                    let resp = ui.selectable_label(
                        self.selected == Some(i),
                        format!("{}\n{}", p.name, p.path),
                    );
                    if resp.clicked() {
                        self.selected = Some(i);
                    }
                    if resp.double_clicked() {
                        open_idx = Some(i);
                    }
                    resp.context_menu(|ui| {
                        if ui.button("Открыть").clicked() {
                            open_idx = Some(i);
                            ui.close_menu();
                        }
                        if ui.button("Убрать из списка").clicked() {
                            delete_idx = Some(i);
                            ui.close_menu();
                        }
                    });
                }
                if let Some(i) = open_idx {
                    self.open_project(i);
                }
                if let Some(i) = delete_idx {
                    self.delete_project(i);
                }
            });

        egui::CentralPanel::default().show(ctx, |ui| {
            ui.heading("Dviglo на GitHub");
            ui.separator();
            if self.loading {
                ui.spinner();
            }
            match &self.repo {
                Some(r) => {
                    ui.hyperlink_to(&r.full_name, &r.html_url);
                    if let Some(d) = &r.description {
                        ui.label(d);
                    }
                    ui.label(format!("Звёзды: {}   Форки: {}", r.stargazers_count, r.forks_count));
                }
                None if !self.loading => {
                    ui.label("Нет данных (проверьте интернет)");
                }
                None => {}
            }

            ui.add_space(12.0);
            ui.heading("Релизы");
            ui.separator();
            egui::ScrollArea::vertical().show(ui, |ui| {
                for r in &self.releases {
                    let title = r.name.clone().unwrap_or_else(|| r.tag_name.clone());
                    ui.hyperlink_to(format!("{} ({})", title, r.tag_name), &r.html_url);
                    if let Some(d) = &r.published_at {
                        ui.label(format!("   опубликован: {}", d));
                    }
                }
            });
        });

        if self.show_create {
            egui::Window::new("Новый проект")
                .collapsible(false)
                .resizable(false)
                .show(ctx, |ui| {
                    ui.label("Имя проекта:");
                    ui.text_edit_singleline(&mut self.new_name);
                    ui.label(format!(
                        "Папка: {}",
                        project_manager::projects_dir().join(self.new_name.trim()).display()
                    ));
                    ui.horizontal(|ui| {
                        if ui.button("Создать").clicked() {
                            self.create_project();
                        }
                        if ui.button("Отмена").clicked() {
                            self.show_create = false;
                        }
                    });
                });
        }

        if self.loading {
            ctx.request_repaint_after(std::time::Duration::from_millis(200));
        }
    }
}

fn open_path(path: &str) -> std::io::Result<()> {
    let (cmd, args): (&str, Vec<&str>) = if cfg!(windows) {
        ("explorer", vec![path])
    } else if cfg!(target_os = "macos") {
        ("open", vec![path])
    } else {
        ("xdg-open", vec![path])
    };
    Command::new(cmd).args(args).spawn().map(|_| ())
}
