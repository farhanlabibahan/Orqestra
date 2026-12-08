use tauri::{TitleBarStyle, WebviewUrl, WebviewWindowBuilder};

/// The desktop app is a shell around the Next.js app (design.md 9.3, option A).
/// Sign-in, database access and cron stay on the server. The window loads the
/// URL from ORQESTRA_URL, defaulting to the local dev server.
const DEFAULT_URL: &str = "http://localhost:3000";

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let raw = std::env::var("ORQESTRA_URL").unwrap_or_else(|_| DEFAULT_URL.to_string());
            let url: tauri::Url = raw.parse().map_err(|e| format!("ORQESTRA_URL is not a valid URL: {e}"))?;
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("Orqestra")
                // macOS: the title bar is transparent and the traffic lights sit over the
                // app, so the window reads as one surface. The app draws a drag strip at the top.
                .title_bar_style(TitleBarStyle::Overlay)
                .hidden_title(true)
                .inner_size(1200.0, 800.0)
                .min_inner_size(960.0, 640.0)
                .build()?;
            window.set_focus()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Orqestra");
}
