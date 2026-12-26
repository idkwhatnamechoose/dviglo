//! Platform — платформенная абстракция

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum PlatformTarget {
    Windows,
    Linux,
    MacOS,
    Web,
    Android,
    iOS,
    PS5,
    PS4,
    PS3,
    PSVita,
    XboxSeries,
    XboxOne,
    Xbox360,
    NintendoSwitch,
    Homebrew,
}

pub struct Platform {
    pub target: PlatformTarget,
}

impl Platform {
    pub fn detect() -> Self {
        #[cfg(target_os = "windows")]
        return Self { target: PlatformTarget::Windows };
        #[cfg(target_os = "linux")]
        return Self { target: PlatformTarget::Linux };
        #[cfg(target_os = "macos")]
        return Self { target: PlatformTarget::MacOS };
        #[cfg(target_os = "android")]
        return Self { target: PlatformTarget::Android };
        #[cfg(target_os = "ios")]
        return Self { target: PlatformTarget::iOS };
        #[cfg(target_arch = "wasm32")]
        return Self { target: PlatformTarget::Web };
        #[allow(unreachable_code)]
        Self { target: PlatformTarget::Linux }
    }

    pub fn name(&self) -> &str {
        match self.target {
            PlatformTarget::Windows => "Windows",
            PlatformTarget::Linux => "Linux",
            PlatformTarget::MacOS => "macOS",
            PlatformTarget::Web => "Web",
            PlatformTarget::Android => "Android",
            PlatformTarget::iOS => "iOS",
            PlatformTarget::PS5 => "PlayStation 5",
            PlatformTarget::PS4 => "PlayStation 4",
            PlatformTarget::PS3 => "PlayStation 3",
            PlatformTarget::PSVita => "PlayStation Vita",
            PlatformTarget::XboxSeries => "Xbox Series X|S",
            PlatformTarget::XboxOne => "Xbox One",
            PlatformTarget::Xbox360 => "Xbox 360",
            PlatformTarget::NintendoSwitch => "Nintendo Switch",
            PlatformTarget::Homebrew => "Homebrew",
        }
    }

    pub fn is_console(&self) -> bool {
        matches!(self.target, PlatformTarget::PS5 | PlatformTarget::PS4 | PlatformTarget::PS3 |
            PlatformTarget::PSVita | PlatformTarget::XboxSeries | PlatformTarget::XboxOne |
            PlatformTarget::Xbox360 | PlatformTarget::NintendoSwitch)
    }

    pub fn is_mobile(&self) -> bool {
        matches!(self.target, PlatformTarget::Android | PlatformTarget::iOS)
    }
}
