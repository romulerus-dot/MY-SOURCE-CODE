#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod crypt;
mod db;
mod parser;

use clap::Parser;
use db::{DashboardPayload, MatchHighlight};
use eframe::egui::{self, Color32, Margin, RichText, Rounding, Stroke};
use notify::{Config, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const CONFIG_FILE: &str = "bal-tracker-config.json";

const BG_CARD: Color32 = Color32::from_rgb(18, 24, 38);
const BG_CARD_ALT: Color32 = Color32::from_rgb(24, 32, 50);
const BORDER: Color32 = Color32::from_rgb(38, 50, 74);
const TEXT_MUTED: Color32 = Color32::from_rgb(143, 161, 191);
const ACCENT: Color32 = Color32::from_rgb(56, 189, 248);
const GREEN: Color32 = Color32::from_rgb(34, 197, 94);
const AMBER: Color32 = Color32::from_rgb(245, 158, 11);
const RED: Color32 = Color32::from_rgb(239, 68, 68);

#[derive(Parser, Debug)]
#[command(name = "bal-tracker", about = "SP Football Life / PES 2021 Become a Legend Desktop Tracker")]
struct CliArgs {
    /// Optional path to Become a Legend save file (BL00000000)
    #[arg(short, long)]
    save: Option<PathBuf>,

    /// Optional path to SmokePatch FL_key.bin (64 bytes, required for FL27)
    #[arg(short, long)]
    key: Option<PathBuf>,

    /// Path to permanent SQLite career database
    #[arg(short, long, default_value = "career.db")]
    db: PathBuf,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct SavedConfig {
    save_path: Option<PathBuf>,
    key_path: Option<PathBuf>,
}

#[derive(PartialEq, Eq, Clone, Copy)]
enum Tab {
    Overview,
    Matches,
    Attributes,
    League,
    Transfers,
    Achievements,
}

enum TrophyAction {
    Add {
        player_id: u32,
        season: String,
        title: String,
        kind: String,
        club: String,
        notes: String,
    },
    Delete(i64),
}

struct SharedState {
    payload: Option<Arc<DashboardPayload>>,
    error: Option<String>,
    watcher_active: bool,
}

struct BalApp {
    save_path: Option<PathBuf>,
    key_path: Option<PathBuf>,
    db_path: PathBuf,
    tab: Tab,
    match_filter: String,
    trophy_form_open: bool,
    trophy_title: String,
    trophy_season: String,
    trophy_club: String,
    trophy_kind_idx: usize,
    trophy_notes: String,
    shared: Arc<Mutex<SharedState>>,
    watcher_stop: Option<Arc<AtomicBool>>,
}

fn lock_shared(shared: &Arc<Mutex<SharedState>>) -> std::sync::MutexGuard<'_, SharedState> {
    shared.lock().unwrap_or_else(|e| e.into_inner())
}

fn format_money(v: Option<i64>) -> String {
    match v {
        Some(n) if n > 0 => {
            let s = n.to_string();
            let mut out = String::new();
            for (i, ch) in s.chars().rev().enumerate() {
                if i > 0 && i % 3 == 0 {
                    out.push(',');
                }
                out.push(ch);
            }
            format!("€{}", out.chars().rev().collect::<String>())
        }
        _ => "—".to_string(),
    }
}

fn rating_color(r: f64) -> Color32 {
    if r >= 7.0 {
        GREEN
    } else if r >= 6.0 {
        AMBER
    } else {
        RED
    }
}

fn result_color(res: &str) -> Color32 {
    match res {
        "W" => GREEN,
        "D" => AMBER,
        _ => RED,
    }
}

fn attr_color(v: u8) -> Color32 {
    if v >= 85 {
        GREEN
    } else if v >= 75 {
        ACCENT
    } else if v >= 65 {
        AMBER
    } else {
        Color32::from_rgb(148, 163, 184)
    }
}

fn card_frame() -> egui::Frame {
    egui::Frame::none()
        .fill(BG_CARD)
        .stroke(Stroke::new(1.0, BORDER))
        .rounding(Rounding::same(10.0))
        .inner_margin(Margin::same(14.0))
}

fn detect_default_save() -> Option<PathBuf> {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?;
    let candidates = [
        PathBuf::from(&home).join(r"Documents\SPGAME\Football Life\2027\save\BL00000000"),
        PathBuf::from(&home).join(r"Documents\SPGAME\Football Life\2026\save\BL00000000"),
        PathBuf::from(&home).join(r"Documents\KONAMI\eFootball PES 2021 SEASON UPDATE\save\BL00000000"),
    ];
    candidates.into_iter().find(|p| p.exists())
}

fn detect_default_key() -> Option<PathBuf> {
    let local = PathBuf::from("FL_key.bin");
    if local.exists() {
        return Some(local);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let p = dir.join("FL_key.bin");
            if p.exists() {
                return Some(p);
            }
        }
    }
    None
}

fn run_sync(
    save_path: &Path,
    key_path: Option<&Path>,
    db_path: &Path,
) -> Result<DashboardPayload, String> {
    let key_bytes = match key_path {
        Some(kp) => Some(crypt::load_key_file(kp)?),
        None => None,
    };
    let dec = crypt::decrypt_save_file(save_path, key_bytes.as_ref())?;
    let career = parser::parse_career(&dec.file_type, &dec.game_version, &dec.description, &dec.data)?;
    db::sync_and_build_dashboard(db_path, career)
}

impl BalApp {
    fn new(cc: &eframe::CreationContext<'_>, cli: CliArgs) -> Self {
        let mut visuals = egui::Visuals::dark();
        visuals.panel_fill = Color32::from_rgb(11, 15, 23);
        visuals.extreme_bg_color = Color32::from_rgb(15, 21, 34);
        cc.egui_ctx.set_visuals(visuals);

        let saved_cfg: SavedConfig = fs::read_to_string(CONFIG_FILE)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        let save_path = cli
            .save
            .or(saved_cfg.save_path)
            .or_else(detect_default_save);
        let key_path = cli
            .key
            .or(saved_cfg.key_path)
            .or_else(detect_default_key);

        let mut app = Self {
            save_path,
            key_path,
            db_path: cli.db,
            tab: Tab::Overview,
            match_filter: String::new(),
            trophy_form_open: false,
            trophy_title: String::new(),
            trophy_season: String::new(),
            trophy_club: String::new(),
            trophy_kind_idx: 0,
            trophy_notes: String::new(),
            shared: Arc::new(Mutex::new(SharedState {
                payload: None,
                error: None,
                watcher_active: false,
            })),
            watcher_stop: None,
        };

        if app.save_path.is_some() {
            app.sync_now();
            app.restart_watcher(cc.egui_ctx.clone());
        }
        app
    }

    fn persist_config(&self) {
        let cfg = SavedConfig {
            save_path: self.save_path.clone(),
            key_path: self.key_path.clone(),
        };
        if let Ok(json) = serde_json::to_string_pretty(&cfg) {
            let _ = fs::write(CONFIG_FILE, json);
        }
    }

    fn reset_transient_forms(&mut self) {
        self.match_filter.clear();
        self.trophy_form_open = false;
        self.trophy_title.clear();
        self.trophy_season.clear();
        self.trophy_club.clear();
        self.trophy_notes.clear();
        self.trophy_kind_idx = 0;
    }

    fn sync_now(&mut self) {
        let Some(save_path) = self.save_path.clone() else {
            lock_shared(&self.shared).error =
                Some("Select your BL00000000 save file to begin.".to_string());
            return;
        };
        match run_sync(&save_path, self.key_path.as_deref(), &self.db_path) {
            Ok(payload) => {
                let mut s = lock_shared(&self.shared);
                s.payload = Some(Arc::new(payload));
                s.error = None;
            }
            Err(e) => {
                lock_shared(&self.shared).error = Some(e);
            }
        }
    }

    fn restart_watcher(&mut self, ctx: egui::Context) {
        if let Some(prev) = self.watcher_stop.take() {
            prev.store(true, Ordering::Relaxed);
        }
        lock_shared(&self.shared).watcher_active = false;

        let Some(save_path) = self.save_path.clone() else {
            return;
        };
        let key_path = self.key_path.clone();
        let db_path = self.db_path.clone();
        let shared = self.shared.clone();
        let stop = Arc::new(AtomicBool::new(false));
        let stop_bg = stop.clone();
        self.watcher_stop = Some(stop);

        std::thread::spawn(move || {
            let Some(parent) = save_path.parent().map(|p| p.to_path_buf()) else {
                if !stop_bg.load(Ordering::Relaxed) {
                    lock_shared(&shared).error =
                        Some("Auto-Watch unavailable: save file has no parent directory.".to_string());
                    ctx.request_repaint();
                }
                return;
            };
            let target_name = save_path.file_name().map(|n| n.to_os_string());
            let (tx, rx) = std::sync::mpsc::channel();
            let mut watcher = match RecommendedWatcher::new(tx, Config::default()) {
                Ok(w) => w,
                Err(e) => {
                    if !stop_bg.load(Ordering::Relaxed) {
                        lock_shared(&shared).error =
                            Some(format!("Auto-Watch failed to initialize: {}", e));
                        ctx.request_repaint();
                    }
                    return;
                }
            };
            if let Err(e) = watcher.watch(&parent, RecursiveMode::NonRecursive) {
                if !stop_bg.load(Ordering::Relaxed) {
                    lock_shared(&shared).error =
                        Some(format!("Auto-Watch failed to monitor save folder: {}", e));
                    ctx.request_repaint();
                }
                return;
            }
            if !stop_bg.load(Ordering::Relaxed) {
                lock_shared(&shared).watcher_active = true;
                ctx.request_repaint();
            }

            let mut last_trigger: Option<Instant> = None;
            while !stop_bg.load(Ordering::Relaxed) {
                match rx.recv_timeout(Duration::from_millis(500)) {
                    Ok(Ok(ev)) => {
                        let hit = ev
                            .paths
                            .iter()
                            .any(|p| p.file_name().map(|n| n.to_os_string()) == target_name);
                        let cooled_down = last_trigger
                            .map(|t| t.elapsed() >= Duration::from_secs(2))
                            .unwrap_or(true);
                        if hit && cooled_down {
                            last_trigger = Some(Instant::now());
                            std::thread::sleep(Duration::from_millis(800));
                            if stop_bg.load(Ordering::Relaxed) {
                                break;
                            }
                            match run_sync(&save_path, key_path.as_deref(), &db_path) {
                                Ok(payload) => {
                                    let mut s = lock_shared(&shared);
                                    s.payload = Some(Arc::new(payload));
                                    s.error = None;
                                }
                                Err(e) => {
                                    lock_shared(&shared).error =
                                        Some(format!("Auto-sync failed: {}", e));
                                }
                            }
                            ctx.request_repaint();
                        }
                    }
                    Ok(Err(e)) => {
                        if !stop_bg.load(Ordering::Relaxed) {
                            lock_shared(&shared).error =
                                Some(format!("File watcher error: {}", e));
                            ctx.request_repaint();
                        }
                    }
                    Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {}
                    Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
                }
            }
            if !stop_bg.load(Ordering::Relaxed) {
                lock_shared(&shared).watcher_active = false;
                ctx.request_repaint();
            }
        });
    }

    fn render_achievements(
        &mut self,
        ui: &mut egui::Ui,
        data: &DashboardPayload,
    ) -> Option<TrophyAction> {
        let mut action: Option<TrophyAction> = None;
        let ms = &data.milestones;

        ui.columns(2, |cols| {
            // Left Column: Trophy Cabinet + Archived Season Finishes
            card_frame().show(&mut cols[0], |ui| {
                let team_cnt = data.trophies.iter().filter(|t| t.kind == "Team Trophy").count();
                let indiv_cnt = data.trophies.iter().filter(|t| t.kind != "Team Trophy").count();

                ui.horizontal_wrapped(|ui| {
                    ui.label(RichText::new("Trophy Cabinet & Awards").size(15.0).strong());
                    ui.label(
                        RichText::new(format!("({} Team · {} Individual)", team_cnt, indiv_cnt))
                            .color(TEXT_MUTED)
                            .size(12.5),
                    );
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let btn_text = if self.trophy_form_open {
                            "Cancel"
                        } else {
                            "+ Log Trophy / Award"
                        };
                        if ui.button(btn_text).clicked() {
                            self.trophy_form_open = !self.trophy_form_open;
                            if self.trophy_form_open {
                                self.trophy_season = data.live.season_label.clone();
                                self.trophy_club = data.live.club_name.clone();
                            }
                        }
                    });
                });

                if self.trophy_form_open {
                    ui.add_space(8.0);
                    egui::Frame::none()
                        .fill(BG_CARD_ALT)
                        .stroke(Stroke::new(1.0, BORDER))
                        .rounding(Rounding::same(8.0))
                        .inner_margin(Margin::same(10.0))
                        .show(ui, |ui| {
                            ui.horizontal_wrapped(|ui| {
                                ui.label(RichText::new("Quick presets:").color(TEXT_MUTED).size(11.5));
                                for (preset, kind_i) in [
                                    ("League Title", 0usize),
                                    ("Domestic Cup", 0),
                                    ("Champions League", 0),
                                    ("Golden Boot", 1),
                                    ("Top Assister", 1),
                                    ("Team of the Season", 1),
                                ] {
                                    if ui.small_button(preset).clicked() {
                                        self.trophy_title = preset.to_string();
                                        self.trophy_kind_idx = kind_i;
                                    }
                                }
                            });
                            ui.add_space(6.0);
                            ui.horizontal(|ui| {
                                ui.label("Type:");
                                ui.selectable_value(&mut self.trophy_kind_idx, 0, "Team Trophy");
                                ui.selectable_value(&mut self.trophy_kind_idx, 1, "Individual Award");
                            });
                            ui.add_space(4.0);
                            egui::Grid::new("add_trophy_form")
                                .num_columns(2)
                                .spacing([10.0, 6.0])
                                .show(ui, |ui| {
                                    ui.label("Title:");
                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.trophy_title)
                                            .hint_text("e.g. UEFA Champions League / Golden Boot")
                                            .desired_width(260.0),
                                    );
                                    ui.end_row();
                                    ui.label("Season:");
                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.trophy_season)
                                            .hint_text("e.g. 2026/27")
                                            .desired_width(140.0),
                                    );
                                    ui.end_row();
                                    ui.label("Club:");
                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.trophy_club)
                                            .desired_width(220.0),
                                    );
                                    ui.end_row();
                                    ui.label("Notes:");
                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.trophy_notes)
                                            .hint_text("Optional (e.g. 28 goals, Final MOTM)")
                                            .desired_width(260.0),
                                    );
                                    ui.end_row();
                                });
                            ui.add_space(6.0);
                            if ui.button("Save to Cabinet").clicked() && !self.trophy_title.trim().is_empty() {
                                let kind = if self.trophy_kind_idx == 0 {
                                    "Team Trophy"
                                } else {
                                    "Individual Award"
                                };
                                action = Some(TrophyAction::Add {
                                    player_id: data.live.player.id,
                                    season: self.trophy_season.clone(),
                                    title: self.trophy_title.clone(),
                                    kind: kind.to_string(),
                                    club: self.trophy_club.clone(),
                                    notes: self.trophy_notes.clone(),
                                });
                                self.trophy_title.clear();
                                self.trophy_notes.clear();
                                self.trophy_form_open = false;
                            }
                        });
                }

                ui.add_space(8.0);
                if data.trophies.is_empty() {
                    ui.label(
                        RichText::new(
                            "No trophies or awards yet. Completed league titles and World POTY podiums auto-log on sync, or click '+ Log Trophy / Award' to record cups and individual honours.",
                        )
                        .color(TEXT_MUTED),
                    );
                } else {
                    for tr in &data.trophies {
                        let badge_color = if tr.kind == "Team Trophy" { AMBER } else { ACCENT };
                        egui::Frame::none()
                            .fill(BG_CARD_ALT)
                            .rounding(Rounding::same(6.0))
                            .inner_margin(Margin::same(8.0))
                            .show(ui, |ui| {
                                ui.horizontal_wrapped(|ui| {
                                    ui.label(RichText::new(&tr.season).strong().color(TEXT_MUTED));
                                    ui.label(RichText::new(format!("[{}]", tr.kind)).strong().color(badge_color));
                                    ui.label(RichText::new(&tr.title).strong());
                                    if tr.auto_logged {
                                        ui.label(RichText::new("AUTO").size(10.5).color(GREEN));
                                    }
                                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                        let tip = if tr.auto_logged {
                                            "Dismiss auto-logged entry"
                                        } else {
                                            "Remove entry"
                                        };
                                        if ui.small_button("×").on_hover_text(tip).clicked() {
                                            action = Some(TrophyAction::Delete(tr.id));
                                        }
                                    });
                                });
                                let sub = if tr.notes.is_empty() {
                                    tr.club.clone()
                                } else {
                                    format!("{} · {}", tr.club, tr.notes)
                                };
                                ui.label(RichText::new(sub).size(12.0).color(TEXT_MUTED));
                            });
                        ui.add_space(5.0);
                    }
                }
            });

            cols[0].add_space(10.0);

            card_frame().show(&mut cols[0], |ui| {
                ui.label(RichText::new("Archived League Finishes").size(15.0).strong());
                ui.add_space(6.0);
                if data.season_finishes.is_empty() {
                    ui.label(RichText::new("League finishes are recorded automatically as you play.").color(TEXT_MUTED));
                } else {
                    ui.push_id("finishes_hscroll", |ui| {
                        egui::ScrollArea::horizontal().show(ui, |ui| {
                            egui::Grid::new("season_finishes_grid")
                                .striped(true)
                                .spacing([12.0, 5.0])
                                .show(ui, |ui| {
                                    for h in ["Season", "League", "Club", "Pos", "P", "Pts", "GD"] {
                                        ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                                    }
                                    ui.end_row();
                                    for f in &data.season_finishes {
                                        let pos_text = format!("#{}/{}", f.position, f.teams_count);
                                        let pos_rt = if f.position == 1 {
                                            RichText::new(pos_text).strong().color(AMBER)
                                        } else if f.position <= 4 {
                                            RichText::new(pos_text).strong().color(GREEN)
                                        } else {
                                            RichText::new(pos_text)
                                        };
                                        ui.label(&f.season);
                                        ui.label(&f.league_name);
                                        ui.label(&f.club);
                                        ui.label(pos_rt);
                                        ui.label(f.played.to_string());
                                        ui.label(RichText::new(f.points.to_string()).strong());
                                        ui.label(if f.gd >= 0 {
                                            format!("+{}", f.gd)
                                        } else {
                                            f.gd.to_string()
                                        });
                                        ui.end_row();
                                    }
                                });
                        });
                    });
                }
            });

            // Right Column: Streaks & Milestones + Personal Match Records
            card_frame().show(&mut cols[1], |ui| {
                ui.label(RichText::new("Streaks & Match Milestones").size(15.0).strong());
                ui.add_space(8.0);
                let items = [
                    ("HAT-TRICKS (3+ G)", ms.hat_tricks.to_string()),
                    ("BRACES (2 G)", ms.braces.to_string()),
                    ("2+ ASSIST GAMES", ms.assist_doubles.to_string()),
                    ("8.0+ RATED GAMES", ms.motm_tier_games.to_string()),
                    (
                        "BEST SCORING STREAK",
                        format!("{} (now: {})", ms.best_scoring_streak, ms.current_scoring_streak),
                    ),
                    (
                        "BEST G+A STREAK",
                        format!("{} (now: {}, {} G+A gms)", ms.best_ga_streak, ms.current_ga_streak, ms.ga_games),
                    ),
                    ("BEST WIN STREAK", ms.best_win_streak.to_string()),
                    ("BEST UNBEATEN RUN", ms.best_unbeaten_streak.to_string()),
                ];
                ui.columns(2, |scols| {
                    for (idx, (lbl, val)) in items.iter().enumerate() {
                        let c = &mut scols[idx % 2];
                        egui::Frame::none()
                            .fill(BG_CARD_ALT)
                            .rounding(Rounding::same(6.0))
                            .inner_margin(Margin::same(8.0))
                            .show(c, |ui| {
                                ui.set_width(ui.available_width());
                                ui.label(RichText::new(*lbl).size(10.5).color(TEXT_MUTED));
                                ui.label(RichText::new(val).size(16.0).strong());
                            });
                        c.add_space(6.0);
                    }
                });
            });

            cols[1].add_space(10.0);

            card_frame().show(&mut cols[1], |ui| {
                ui.label(RichText::new("Personal Single-Match Records").size(15.0).strong());
                ui.add_space(8.0);
                render_record_row(
                    ui,
                    "Highest Match Rating",
                    ms.highest_rating.as_ref(),
                    |h| format!("{:.1} rating ({}G {}A)", h.rating, h.goals, h.assists),
                    GREEN,
                );
                render_record_row(
                    ui,
                    "Most Goals in a Match",
                    ms.most_goals_match.as_ref(),
                    |h| format!("{} goals ({:.1} rating)", h.goals, h.rating),
                    AMBER,
                );
                render_record_row(
                    ui,
                    "Most Assists in a Match",
                    ms.most_assists_match.as_ref(),
                    |h| format!("{} assists ({:.1} rating)", h.assists, h.rating),
                    ACCENT,
                );
                render_record_row(
                    ui,
                    "Best Goal Contributions (G+A)",
                    ms.most_ga_match.as_ref(),
                    |h| format!("{} G+A ({}G {}A)", h.goals + h.assists, h.goals, h.assists),
                    GREEN,
                );
                render_record_row(
                    ui,
                    "Biggest Win",
                    ms.biggest_win.as_ref(),
                    |h| format!("Score {} ({}G {}A)", h.score, h.goals, h.assists),
                    ACCENT,
                );
            });
        });

        ui.add_space(10.0);

        // Full-width Career Badges Card
        card_frame().show(ui, |ui| {
            let unlocked_cnt = ms.badges.iter().filter(|b| b.unlocked).count();
            ui.label(
                RichText::new(format!(
                    "Career Milestone Badges ({}/{} Unlocked)",
                    unlocked_cnt,
                    ms.badges.len()
                ))
                .size(15.0)
                .strong(),
            );
            ui.add_space(8.0);
            ui.columns(4, |bcols| {
                for (idx, b) in ms.badges.iter().enumerate() {
                    let c = &mut bcols[idx % 4];
                    let stroke = if b.unlocked {
                        Stroke::new(1.0, GREEN)
                    } else {
                        Stroke::new(1.0, BORDER)
                    };
                    let fill = if b.unlocked {
                        Color32::from_rgb(18, 36, 32)
                    } else {
                        BG_CARD_ALT
                    };
                    egui::Frame::none()
                        .fill(fill)
                        .stroke(stroke)
                        .rounding(Rounding::same(8.0))
                        .inner_margin(Margin::same(10.0))
                        .show(c, |ui| {
                            ui.set_width(ui.available_width());
                            let prefix = if b.unlocked { "★ " } else { "○ " };
                            let title_color = if b.unlocked { GREEN } else { TEXT_MUTED };
                            ui.label(
                                RichText::new(format!("{}{}", prefix, b.title))
                                    .strong()
                                    .color(title_color),
                            );
                            ui.label(RichText::new(&b.detail).size(11.5).color(TEXT_MUTED));
                        });
                    c.add_space(8.0);
                }
            });
        });

        action
    }
}

fn render_record_row<F>(
    ui: &mut egui::Ui,
    label: &str,
    rec: Option<&MatchHighlight>,
    headline: F,
    color: Color32,
) where
    F: Fn(&MatchHighlight) -> String,
{
    egui::Frame::none()
        .fill(BG_CARD_ALT)
        .rounding(Rounding::same(6.0))
        .inner_margin(Margin::same(8.0))
        .show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.horizontal_wrapped(|ui| {
                ui.label(RichText::new(label).color(TEXT_MUTED).size(12.0));
                if let Some(h) = rec {
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        ui.label(RichText::new(headline(h)).strong().color(color));
                    });
                } else {
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        ui.label(RichText::new("—").color(TEXT_MUTED));
                    });
                }
            });
            if let Some(h) = rec {
                ui.label(
                    RichText::new(format!(
                        "{} · {} {} {} ({}) · {}",
                        h.date,
                        h.club,
                        if h.is_home { "vs" } else { "@" },
                        h.opponent,
                        h.score,
                        h.competition
                    ))
                    .size(11.5)
                    .color(TEXT_MUTED),
                );
            }
        });
    ui.add_space(5.0);
}

impl eframe::App for BalApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        let (payload, error_msg, watcher_active) = {
            let guard = lock_shared(&self.shared);
            (guard.payload.clone(), guard.error.clone(), guard.watcher_active)
        };

        egui::TopBottomPanel::top("top_bar")
            .frame(
                egui::Frame::none()
                    .fill(Color32::from_rgb(15, 21, 34))
                    .stroke(Stroke::new(1.0, BORDER))
                    .inner_margin(Margin::symmetric(16.0, 10.0)),
            )
            .show(ctx, |ui| {
                ui.horizontal_wrapped(|ui| {
                    ui.label(RichText::new("BAL-TRACKER").size(17.0).strong().color(ACCENT));
                    ui.separator();

                    if ui.button("Select Save (BL00000000)...").clicked() {
                        if let Some(p) = rfd::FileDialog::new()
                            .set_title("Select Become a Legend Save (BL00000000)")
                            .pick_file()
                        {
                            self.save_path = Some(p);
                            self.reset_transient_forms();
                            self.persist_config();
                            self.sync_now();
                            self.restart_watcher(ctx.clone());
                        }
                    }

                    let key_label = if self.key_path.is_some() {
                        "FL_key.bin (Loaded)..."
                    } else {
                        "Select FL_key.bin..."
                    };
                    if ui.button(key_label).clicked() {
                        if let Some(p) = rfd::FileDialog::new()
                            .set_title("Select SmokePatch FL_key.bin (64 bytes)")
                            .add_filter("Key file", &["bin"])
                            .pick_file()
                        {
                            self.key_path = Some(p);
                            self.persist_config();
                            self.sync_now();
                            self.restart_watcher(ctx.clone());
                        }
                    }

                    if ui.button("Sync Now").clicked() {
                        self.sync_now();
                    }

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let status = if watcher_active {
                            RichText::new("● Auto-Watch Live").color(GREEN).size(12.0)
                        } else {
                            RichText::new("○ Watcher Idle").color(TEXT_MUTED).size(12.0)
                        };
                        ui.label(status);
                        if let Some(ref p) = payload {
                            ui.label(
                                RichText::new(format!("Synced: {}", p.last_synced_at))
                                    .color(TEXT_MUTED)
                                    .size(12.0),
                            );
                        }
                    });
                });

                if payload.is_some() {
                    ui.add_space(6.0);
                    ui.horizontal_wrapped(|ui| {
                        for (t, label) in [
                            (Tab::Overview, "Overview"),
                            (Tab::Matches, "Match Log"),
                            (Tab::Attributes, "Attributes & Profile"),
                            (Tab::League, "League & Fixtures"),
                            (Tab::Transfers, "Transfers & History"),
                            (Tab::Achievements, "Achievements & Trophies"),
                        ] {
                            let selected = self.tab == t;
                            if ui
                                .selectable_label(selected, RichText::new(label).size(13.5).strong())
                                .clicked()
                            {
                                self.tab = t;
                            }
                        }
                    });
                }
            });

        let mut pending_trophy_action: Option<TrophyAction> = None;

        egui::CentralPanel::default().show(ctx, |ui| {
            if let Some(err) = &error_msg {
                egui::Frame::none()
                    .fill(Color32::from_rgb(55, 20, 26))
                    .stroke(Stroke::new(1.0, RED))
                    .rounding(Rounding::same(8.0))
                    .inner_margin(Margin::same(10.0))
                    .show(ui, |ui| {
                        ui.label(RichText::new(err).color(Color32::from_rgb(254, 202, 202)));
                    });
                ui.add_space(10.0);
            }

            let Some(data) = payload else {
                ui.centered_and_justified(|ui| {
                    card_frame().show(ui, |ui| {
                        ui.vertical_centered(|ui| {
                            ui.label(RichText::new("Welcome to BAL-Tracker").size(22.0).strong());
                            ui.add_space(8.0);
                            ui.label(
                                RichText::new(
                                    "1. Click 'Select FL_key.bin...' (required for SP Football Life 2027).\n\
                                     2. Click 'Select Save (BL00000000)...' to load your Become a Legend career.\n\n\
                                     Read-only mode: your save file is never modified.",
                                )
                                .color(TEXT_MUTED),
                            );
                        });
                    });
                });
                return;
            };

            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    render_hero_and_kpis(ui, &data);
                    ui.add_space(12.0);
                    match self.tab {
                        Tab::Overview => render_overview(ui, &data),
                        Tab::Matches => render_matches(ui, &data, &mut self.match_filter),
                        Tab::Attributes => render_attributes(ui, &data),
                        Tab::League => render_league(ui, &data),
                        Tab::Transfers => render_transfers(ui, &data),
                        Tab::Achievements => {
                            pending_trophy_action = self.render_achievements(ui, &data);
                        }
                    }
                });
        });

        if let Some(act) = pending_trophy_action {
            let res = match act {
                TrophyAction::Add {
                    player_id,
                    season,
                    title,
                    kind,
                    club,
                    notes,
                } => db::add_trophy(&self.db_path, player_id, &season, &title, &kind, &club, &notes),
                TrophyAction::Delete(id) => db::delete_trophy(&self.db_path, id),
            };
            match res {
                Ok(()) => self.sync_now(),
                Err(e) => {
                    lock_shared(&self.shared).error = Some(e);
                }
            }
        }
    }
}

fn render_hero_and_kpis(ui: &mut egui::Ui, data: &DashboardPayload) {
    let live = &data.live;
    let p = &live.player;
    let prof = p.profile.as_ref();

    card_frame().show(ui, |ui| {
        ui.horizontal_wrapped(|ui| {
            let title = match prof {
                Some(pr) => format!("{} ({})", p.name, pr.position),
                None => p.name.clone(),
            };
            ui.label(RichText::new(title).size(24.0).strong());
            ui.add_space(8.0);
            ui.label(RichText::new(&live.club_name).size(15.0).strong().color(ACCENT));
            if let Some(lg) = &live.league_name {
                ui.label(RichText::new(format!("· {}", lg)).color(TEXT_MUTED));
            }
            ui.label(
                RichText::new(format!("· {} ({})", live.game_date, live.season_label))
                    .color(TEXT_MUTED),
            );
        });
        ui.add_space(4.0);
        ui.horizontal_wrapped(|ui| {
            if let Some(pr) = prof {
                ui.label(format!("Age: {}", pr.age));
                ui.label(RichText::new(format!("· Form: {}", pr.form_arrow)).color(TEXT_MUTED));
                ui.label(
                    RichText::new(format!("· Value: {}", format_money(pr.market_value)))
                        .color(TEXT_MUTED),
                );
            }
            ui.label(
                RichText::new(format!("· Salary: {}/yr", format_money(p.salary))).color(TEXT_MUTED),
            );
            if let Some(cu) = &p.contract_until {
                ui.label(RichText::new(format!("· Contract until: {}", cu)).color(TEXT_MUTED));
            }
            ui.label(RichText::new(format!("· {}", live.game_version)).color(TEXT_MUTED));
        });
    });

    ui.add_space(10.0);

    let t = &data.career_totals;
    let ga90 = if t.minutes > 0 {
        format!("{:.2}", ((t.goals + t.assists) as f64 / t.minutes as f64) * 90.0)
    } else {
        "0.00".to_string()
    };

    let kpis = [
        ("APPEARANCES", format!("{} ({} st)", t.apps, t.starts)),
        ("GOALS", t.goals.to_string()),
        ("ASSISTS", t.assists.to_string()),
        ("AVG RATING", format!("{:.2}", t.avg_rating)),
        ("G+A / 90", ga90),
        ("MINUTES", t.minutes.to_string()),
        ("RECORD", format!("{}W-{}D-{}L", t.wins, t.draws, t.losses)),
        ("CARDS", format!("{}Y / {}R", t.yellow_cards, t.red_cards)),
    ];

    ui.columns(4, |cols| {
        for (i, (lbl, val)) in kpis.iter().enumerate() {
            let col = &mut cols[i % 4];
            egui::Frame::none()
                .fill(BG_CARD_ALT)
                .stroke(Stroke::new(1.0, BORDER))
                .rounding(Rounding::same(8.0))
                .inner_margin(Margin::same(10.0))
                .show(col, |ui| {
                    ui.set_width(ui.available_width());
                    ui.label(RichText::new(*lbl).size(11.0).color(TEXT_MUTED));
                    ui.label(RichText::new(val).size(20.0).strong());
                });
            col.add_space(8.0);
        }
    });
}

fn render_overview(ui: &mut egui::Ui, data: &DashboardPayload) {
    ui.columns(2, |cols| {
        card_frame().show(&mut cols[0], |ui| {
            ui.label(RichText::new("Career Breakdown by Season & Club").size(15.0).strong());
            ui.add_space(6.0);
            ui.push_id("seasons_hscroll", |ui| {
                egui::ScrollArea::horizontal().show(ui, |ui| {
                    egui::Grid::new("seasons_grid")
                        .striped(true)
                        .spacing([14.0, 6.0])
                        .show(ui, |ui| {
                            for h in ["Season", "Club", "Apps", "Min", "G", "A", "Avg", "Cards"] {
                                ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                            }
                            ui.end_row();
                            for s in &data.seasons {
                                ui.label(&s.season);
                                ui.label(&s.club);
                                ui.label(s.apps.to_string());
                                ui.label(s.minutes.to_string());
                                ui.label(RichText::new(s.goals.to_string()).strong());
                                ui.label(RichText::new(s.assists.to_string()).strong());
                                ui.label(
                                    RichText::new(format!("{:.2}", s.avg_rating))
                                        .strong()
                                        .color(rating_color(s.avg_rating)),
                                );
                                ui.label(format!("{}Y/{}R", s.yellow_cards, s.red_cards));
                                ui.end_row();
                            }
                        });
                });
            });
        });

        cols[0].add_space(10.0);

        card_frame().show(&mut cols[0], |ui| {
            ui.label(RichText::new("Recent Matches (Last 10)").size(15.0).strong());
            ui.add_space(6.0);
            ui.push_id("recent_hscroll", |ui| {
                egui::ScrollArea::horizontal().show(ui, |ui| {
                    egui::Grid::new("recent_grid")
                        .striped(true)
                        .spacing([12.0, 6.0])
                        .show(ui, |ui| {
                            for h in ["Date", "Opponent", "Score", "Res", "G/A", "Rating"] {
                                ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                            }
                            ui.end_row();
                            for m in data.all_matches.iter().take(10) {
                                ui.label(&m.date);
                                ui.label(format!("{} {}", if m.is_home { "vs" } else { "@" }, m.opponent));
                                ui.label(format!("{}-{}", m.home_goals, m.away_goals));
                                ui.label(RichText::new(&m.result).strong().color(result_color(&m.result)));
                                ui.label(format!("{}G {}A", m.goals, m.assists));
                                ui.label(
                                    RichText::new(format!("{:.1}", m.rating))
                                        .strong()
                                        .color(rating_color(m.rating)),
                                );
                                ui.end_row();
                            }
                        });
                });
            });
        });

        card_frame().show(&mut cols[1], |ui| {
            ui.label(RichText::new("Upcoming Fixtures").size(15.0).strong());
            ui.add_space(6.0);
            if data.live.upcoming_matches.is_empty() {
                ui.label(RichText::new("No upcoming fixtures found.").color(TEXT_MUTED));
            } else {
                egui::Grid::new("upcoming_mini_grid")
                    .striped(true)
                    .spacing([12.0, 5.0])
                    .show(ui, |ui| {
                        for u in data.live.upcoming_matches.iter().take(8) {
                            ui.label(RichText::new(&u.date).color(TEXT_MUTED));
                            ui.label(format!("{} vs {}", u.home_team, u.away_team));
                            ui.label(RichText::new(&u.competition).color(TEXT_MUTED).size(11.5));
                            ui.end_row();
                        }
                    });
            }
        });

        cols[1].add_space(10.0);

        if !data.live.last_match_goals.is_empty() {
            card_frame().show(&mut cols[1], |ui| {
                ui.label(RichText::new("Last Match Goal Timeline").size(15.0).strong());
                ui.add_space(6.0);
                for g in &data.live.last_match_goals {
                    let tag = if g.is_player_goal {
                        RichText::new("YOUR GOAL").strong().color(GREEN)
                    } else if g.is_player_assist {
                        RichText::new("YOUR ASSIST").strong().color(ACCENT)
                    } else {
                        RichText::new(format!("Scorer #{}", g.scorer_id)).color(TEXT_MUTED)
                    };
                    ui.horizontal(|ui| {
                        ui.label(RichText::new(format!("{}'", g.minute)).strong());
                        ui.label(tag);
                        ui.label(RichText::new(format!("({}m)", g.distance_m)).color(TEXT_MUTED));
                    });
                }
            });
            cols[1].add_space(10.0);
        }

        card_frame().show(&mut cols[1], |ui| {
            ui.label(RichText::new("Active Offers & Scouting Interest").size(15.0).strong());
            ui.add_space(6.0);
            if data.live.offers.is_empty() && data.live.interests.is_empty() {
                ui.label(RichText::new("No active contract offers or scouting interest.").color(TEXT_MUTED));
            } else {
                for o in &data.live.offers {
                    ui.horizontal_wrapped(|ui| {
                        ui.label(RichText::new(&o.club).strong());
                        ui.label(RichText::new(format!("[{}]", o.status)).color(ACCENT));
                        ui.label(format!("{}/yr", format_money(Some(o.salary))));
                        if let Some(dl) = &o.deadline {
                            ui.label(RichText::new(format!("(deadline {})", dl)).color(TEXT_MUTED));
                        }
                    });
                }
                for i in &data.live.interests {
                    ui.label(
                        RichText::new(format!(
                            "Scouting interest: {} (est. valuation {})",
                            i.club,
                            format_money(Some(i.valuation))
                        ))
                        .color(TEXT_MUTED),
                    );
                }
            }
        });
    });
}

fn render_matches(ui: &mut egui::Ui, data: &DashboardPayload, filter: &mut String) {
    card_frame().show(ui, |ui| {
        ui.horizontal(|ui| {
            ui.label(RichText::new("Complete Career Match Log").size(15.0).strong());
            ui.add_space(12.0);
            ui.add(
                egui::TextEdit::singleline(filter)
                    .hint_text("Filter by opponent, club, competition, or season...")
                    .desired_width(320.0),
            );
        });
        ui.add_space(8.0);

        let q = filter.to_lowercase();
        ui.push_id("matches_hscroll", |ui| {
            egui::ScrollArea::horizontal().show(ui, |ui| {
                egui::Grid::new("all_matches_grid")
                    .striped(true)
                    .spacing([12.0, 6.0])
                    .show(ui, |ui| {
                        for h in [
                            "Date", "Season", "Comp", "Club", "Opponent", "Score", "Res", "Min",
                            "Pos", "G", "A", "Rating", "Card",
                        ] {
                            ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                        }
                        ui.end_row();

                        for m in &data.all_matches {
                            if !q.is_empty() {
                                let hay = format!(
                                    "{} {} {} {} {}",
                                    m.season, m.date, m.competition, m.player_team, m.opponent
                                )
                                .to_lowercase();
                                if !hay.contains(&q) {
                                    continue;
                                }
                            }
                            ui.label(&m.date);
                            ui.label(&m.season);
                            ui.label(&m.competition);
                            ui.label(&m.player_team);
                            ui.label(format!("{} {}", if m.is_home { "vs" } else { "@" }, m.opponent));
                            ui.label(format!(
                                "{}-{}{}",
                                m.home_goals,
                                m.away_goals,
                                if m.aet { " AET" } else { "" }
                            ));
                            ui.label(RichText::new(&m.result).strong().color(result_color(&m.result)));
                            ui.label(format!("{}'{}", m.minutes, if m.starter { "" } else { " (sub)" }));
                            ui.label(&m.pos_played);
                            ui.label(m.goals.to_string());
                            ui.label(m.assists.to_string());
                            ui.label(
                                RichText::new(format!("{:.1}", m.rating))
                                    .strong()
                                    .color(rating_color(m.rating)),
                            );
                            ui.label(m.card.as_deref().unwrap_or("—"));
                            ui.end_row();
                        }
                    });
            });
        });
    });
}

fn render_attributes(ui: &mut egui::Ui, data: &DashboardPayload) {
    let Some(prof) = &data.live.player.profile else {
        card_frame().show(ui, |ui| {
            ui.label("Player attribute block not available for this save.");
        });
        return;
    };

    card_frame().show(ui, |ui| {
        ui.label(RichText::new("Player Profile").size(15.0).strong());
        ui.add_space(6.0);
        ui.horizontal_wrapped(|ui| {
            ui.label(format!("Height: {} cm", prof.height));
            ui.label(format!("· Weight: {} kg", prof.weight));
            ui.label(format!("· Strong Foot: {}", prof.strong_foot));
            if let Some(st) = &prof.playing_style {
                ui.label(format!("· Playing Style: {}", st));
            }
            if let Some(role) = &prof.team_role {
                ui.label(format!("· Team Role: {}", role));
            }
            ui.label(format!("· Manager Trust: {}", prof.affection));
            if prof.unavailable_days > 0 {
                ui.label(
                    RichText::new(format!("· Injured: {} days", prof.unavailable_days))
                        .strong()
                        .color(RED),
                );
            }
            if prof.suspended_matches > 0 {
                ui.label(
                    RichText::new(format!("· Suspended: {} matches", prof.suspended_matches))
                        .strong()
                        .color(AMBER),
                );
            }
        });
    });

    ui.add_space(10.0);

    card_frame().show(ui, |ui| {
        ui.label(
            RichText::new("All 25 Attributes (with growth since first tracked snapshot)")
                .size(15.0)
                .strong(),
        );
        ui.add_space(8.0);

        let mut keys: Vec<&String> = prof.abilities.keys().collect();
        keys.sort();

        ui.columns(3, |cols| {
            for (idx, k) in keys.iter().enumerate() {
                let col = &mut cols[idx % 3];
                let v = prof.abilities.get(k.as_str()).copied().unwrap_or(0);
                let delta = data.ability_deltas.get(k.as_str()).copied().unwrap_or(0);

                egui::Frame::none()
                    .fill(BG_CARD_ALT)
                    .rounding(Rounding::same(6.0))
                    .inner_margin(Margin::same(8.0))
                    .show(col, |ui| {
                        ui.horizontal(|ui| {
                            ui.label(k.as_str());
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                if delta > 0 {
                                    ui.label(RichText::new(format!("+{}", delta)).strong().color(GREEN));
                                } else if delta < 0 {
                                    ui.label(RichText::new(format!("{}", delta)).strong().color(RED));
                                }
                                ui.label(RichText::new(v.to_string()).strong().color(attr_color(v)));
                            });
                        });
                        ui.add(
                            egui::ProgressBar::new(v as f32 / 99.0)
                                .desired_height(6.0)
                                .fill(attr_color(v)),
                        );
                    });
                col.add_space(6.0);
            }
        });
    });
}

fn render_league(ui: &mut egui::Ui, data: &DashboardPayload) {
    ui.columns(2, |cols| {
        card_frame().show(&mut cols[0], |ui| {
            let title = data
                .live
                .league_name
                .as_deref()
                .unwrap_or("League Standings");
            ui.label(RichText::new(title).size(15.0).strong());
            ui.add_space(6.0);
            ui.push_id("league_hscroll", |ui| {
                egui::ScrollArea::horizontal().show(ui, |ui| {
                    egui::Grid::new("league_table_grid")
                        .striped(true)
                        .spacing([12.0, 5.0])
                        .show(ui, |ui| {
                            for h in ["#", "Team", "P", "W", "D", "L", "GD", "Pts", "Form"] {
                                ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                            }
                            ui.end_row();
                            for r in &data.live.league_table {
                                let name_rt = if r.is_player_club {
                                    RichText::new(&r.team).strong().color(ACCENT)
                                } else {
                                    RichText::new(&r.team)
                                };
                                ui.label(r.pos.to_string());
                                ui.label(name_rt);
                                ui.label(r.p.to_string());
                                ui.label(r.w.to_string());
                                ui.label(r.d.to_string());
                                ui.label(r.l.to_string());
                                ui.label(if r.gd >= 0 {
                                    format!("+{}", r.gd)
                                } else {
                                    r.gd.to_string()
                                });
                                ui.label(RichText::new(r.pts.to_string()).strong());
                                ui.horizontal(|ui| {
                                    for f in &r.form {
                                        ui.label(RichText::new(f).strong().color(result_color(f)));
                                    }
                                });
                                ui.end_row();
                            }
                        });
                });
            });
        });

        card_frame().show(&mut cols[1], |ui| {
            ui.label(RichText::new("Upcoming Fixtures").size(15.0).strong());
            ui.add_space(6.0);
            egui::Grid::new("upcoming_full_grid")
                .striped(true)
                .spacing([12.0, 6.0])
                .show(ui, |ui| {
                    for h in ["Date", "Competition", "Fixture"] {
                        ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                    }
                    ui.end_row();
                    for u in &data.live.upcoming_matches {
                        ui.label(&u.date);
                        ui.label(RichText::new(&u.competition).color(TEXT_MUTED));
                        ui.label(format!("{} vs {}", u.home_team, u.away_team));
                        ui.end_row();
                    }
                });
        });
    });
}

fn render_transfers(ui: &mut egui::Ui, data: &DashboardPayload) {
    let p = &data.live.player;

    ui.columns(2, |cols| {
        card_frame().show(&mut cols[0], |ui| {
            ui.label(RichText::new("Career History & Debuts").size(15.0).strong());
            ui.add_space(6.0);
            ui.label(format!(
                "First Club: {}  ·  Previous Club: {}  ·  Joined Current: {}",
                p.first_club.as_deref().unwrap_or("—"),
                p.previous_club.as_deref().unwrap_or("—"),
                p.joined_club.as_deref().unwrap_or("—")
            ));
            ui.label(format!(
                "Coach: {}  ·  Stadium: {}  ·  National Team: {}",
                data.live.club_coach.as_deref().unwrap_or("—"),
                data.live.club_stadium.as_deref().unwrap_or("—"),
                data.live.national_team.as_deref().unwrap_or("—")
            ));
            if !p.debuts.is_empty() {
                ui.add_space(8.0);
                for d in &p.debuts {
                    ui.horizontal_wrapped(|ui| {
                        ui.label(RichText::new(format!("[{} Debut]", d.kind)).strong().color(ACCENT));
                        ui.label(format!(
                            "{} — {} vs {} ({})",
                            d.date,
                            d.team.as_deref().unwrap_or("—"),
                            d.opponent.as_deref().unwrap_or("—"),
                            d.competition.as_deref().unwrap_or("—")
                        ));
                    });
                }
            }
        });

        cols[0].add_space(10.0);

        if !data.live.poty.is_empty() {
            card_frame().show(&mut cols[0], |ui| {
                ui.label(RichText::new("World Player of the Year Podiums").size(15.0).strong());
                ui.add_space(6.0);
                for yr in &data.live.poty {
                    ui.label(RichText::new(format!("{}", yr.year)).strong().color(AMBER));
                    for (idx, e) in yr.podium.iter().enumerate() {
                        let label = if e.is_me {
                            format!("  {}. {} ({}) — {} pts", idx + 1, p.name, e.club, e.points)
                        } else {
                            format!("  {}. Player #{} ({}) — {} pts", idx + 1, e.player_id, e.club, e.points)
                        };
                        let rt = if e.is_me {
                            RichText::new(label).strong().color(GREEN)
                        } else {
                            RichText::new(label).color(TEXT_MUTED)
                        };
                        ui.label(rt);
                    }
                    ui.add_space(4.0);
                }
            });
        }

        card_frame().show(&mut cols[1], |ui| {
            ui.label(RichText::new("Logged Club Transfers").size(15.0).strong());
            ui.add_space(6.0);
            if data.transfers.is_empty() {
                ui.label(RichText::new("No club switches logged yet since tracking started.").color(TEXT_MUTED));
            } else {
                egui::Grid::new("transfers_grid")
                    .striped(true)
                    .spacing([12.0, 6.0])
                    .show(ui, |ui| {
                        for h in ["Date", "From", "To", "Salary"] {
                            ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                        }
                        ui.end_row();
                        for tr in &data.transfers {
                            ui.label(&tr.game_date);
                            ui.label(&tr.from_club);
                            ui.label(RichText::new(&tr.to_club).strong());
                            ui.label(format_money(tr.salary));
                            ui.end_row();
                        }
                    });
            }
        });

        cols[1].add_space(10.0);

        card_frame().show(&mut cols[1], |ui| {
            ui.label(RichText::new("Value & Salary Progression").size(15.0).strong());
            ui.add_space(6.0);
            egui::Grid::new("history_pts_grid")
                .striped(true)
                .spacing([12.0, 5.0])
                .show(ui, |ui| {
                    for h in ["Game Date", "Club", "Age", "Salary", "Market Value"] {
                        ui.label(RichText::new(h).strong().color(TEXT_MUTED));
                    }
                    ui.end_row();
                    for pt in data.history_points.iter().rev().take(15) {
                        ui.label(&pt.game_date);
                        ui.label(&pt.club);
                        ui.label(pt.age.map(|a| a.to_string()).unwrap_or_else(|| "—".to_string()));
                        ui.label(format_money(pt.salary));
                        ui.label(format_money(pt.market_value));
                        ui.end_row();
                    }
                });
        });
    });
}

fn main() -> eframe::Result<()> {
    let cli = CliArgs::parse();
    let options = eframe::NativeOptions {
        viewport: eframe::ViewportBuilder::default()
            .with_inner_size([1240.0, 820.0])
            .with_min_inner_size([900.0, 600.0]),
        ..Default::default()
    };
    eframe::run_native(
        "BAL-Tracker — Become a Legend",
        options,
        Box::new(|cc| Ok(Box::new(BalApp::new(cc, cli)))),
    )
}
