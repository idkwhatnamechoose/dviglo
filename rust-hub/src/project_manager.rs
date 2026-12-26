use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectInfo {
    pub name: String,
    pub path: String,
    pub engine_version: String,
}

pub fn projects_dir() -> PathBuf {
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("DvigloProjects")
}

fn index_file() -> PathBuf {
    projects_dir().join("projects.json")
}

pub fn load_projects() -> Vec<ProjectInfo> {
    std::fs::read_to_string(index_file())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn save_projects(projects: &[ProjectInfo]) -> Result<(), String> {
    std::fs::create_dir_all(projects_dir()).map_err(|e| e.to_string())?;
    let data = serde_json::to_string_pretty(projects).map_err(|e| e.to_string())?;
    std::fs::write(index_file(), data).map_err(|e| e.to_string())
}

/// Создаёт папку проекта со стартовым скриптом и возвращает путь к ней.
pub fn create_project(name: &str, engine_version: &str) -> Result<ProjectInfo, String> {
    let path = projects_dir().join(name);
    if path.exists() {
        return Err(format!("Папка '{}' уже существует", name));
    }
    let src = path.join("src");
    std::fs::create_dir_all(&src).map_err(|e| e.to_string())?;

    let main_ds = "// Dviglo DS Script\n\
entity Player {\n\
    var speed = 5.0\n\
    var health = 100\n\
\n\
    on_start() {\n\
        log(\"Player initialized\")\n\
    }\n\
\n\
    on_update(delta) {\n\
        if input_key(\"W\") {\n\
            move_forward(speed * delta)\n\
        }\n\
    }\n\
}\n";
    std::fs::write(src.join("main.ds"), main_ds).map_err(|e| e.to_string())?;

    Ok(ProjectInfo {
        name: name.to_string(),
        path: path.to_string_lossy().to_string(),
        engine_version: engine_version.to_string(),
    })
}
