use serde::Deserialize;
use std::sync::mpsc::Sender;

pub const OWNER: &str = "idkwhatnamechoose";
pub const REPO: &str = "dviglo";

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubRepo {
    pub full_name: String,
    pub description: Option<String>,
    pub stargazers_count: u64,
    pub forks_count: u64,
    pub html_url: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubRelease {
    pub tag_name: String,
    pub name: Option<String>,
    pub published_at: Option<String>,
    pub html_url: String,
}

/// Результат фоновой загрузки данных с GitHub.
pub enum GitHubUpdate {
    Repo(GitHubRepo),
    Releases(Vec<GitHubRelease>),
    Error(String),
}

fn client() -> Result<reqwest::blocking::Client, String> {
    reqwest::blocking::Client::builder()
        .user_agent("dviglo-hub")
        .build()
        .map_err(|e| e.to_string())
}

/// Запускает фоновый поток, который тянет реальные данные с api.github.com
/// и отправляет результат в канал. UI не блокируется.
pub fn spawn_fetch(tx: Sender<GitHubUpdate>) {
    std::thread::spawn(move || {
        let http = match client() {
            Ok(c) => c,
            Err(e) => {
                let _ = tx.send(GitHubUpdate::Error(e));
                return;
            }
        };

        let repo_url = format!("https://api.github.com/repos/{}/{}", OWNER, REPO);
        match http.get(&repo_url).send().and_then(|r| r.error_for_status()) {
            Ok(r) => match r.json::<GitHubRepo>() {
                Ok(repo) => {
                    let _ = tx.send(GitHubUpdate::Repo(repo));
                }
                Err(e) => {
                    let _ = tx.send(GitHubUpdate::Error(format!("repo json: {}", e)));
                }
            },
            Err(e) => {
                let _ = tx.send(GitHubUpdate::Error(format!("repo request: {}", e)));
            }
        }

        let rel_url = format!(
            "https://api.github.com/repos/{}/{}/releases?per_page=10",
            OWNER, REPO
        );
        match http.get(&rel_url).send().and_then(|r| r.error_for_status()) {
            Ok(r) => match r.json::<Vec<GitHubRelease>>() {
                Ok(list) => {
                    let _ = tx.send(GitHubUpdate::Releases(list));
                }
                Err(e) => {
                    let _ = tx.send(GitHubUpdate::Error(format!("releases json: {}", e)));
                }
            },
            Err(e) => {
                let _ = tx.send(GitHubUpdate::Error(format!("releases request: {}", e)));
            }
        }
    });
}
