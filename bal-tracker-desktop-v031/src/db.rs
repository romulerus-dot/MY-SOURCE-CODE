use crate::parser::{ParsedCareer, PlayerMatch};
use chrono::Local;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SeasonSummary {
    pub season: String,
    pub club: String,
    pub apps: u32,
    pub starts: u32,
    pub minutes: u32,
    pub goals: u32,
    pub assists: u32,
    pub avg_rating: f64,
    pub yellow_cards: u32,
    pub red_cards: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransferRecord {
    pub game_date: String,
    pub from_club: String,
    pub to_club: String,
    pub salary: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnapshotPoint {
    pub game_date: String,
    pub club: String,
    pub age: Option<u8>,
    pub salary: Option<i64>,
    pub market_value: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CareerTotals {
    pub apps: u32,
    pub starts: u32,
    pub minutes: u32,
    pub goals: u32,
    pub assists: u32,
    pub avg_rating: f64,
    pub yellow_cards: u32,
    pub red_cards: u32,
    pub wins: u32,
    pub draws: u32,
    pub losses: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrophyRecord {
    pub id: i64,
    pub season: String,
    pub title: String,
    pub kind: String,
    pub club: String,
    pub notes: String,
    pub auto_logged: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SeasonFinish {
    pub season: String,
    pub league_name: String,
    pub club: String,
    pub position: u32,
    pub teams_count: u32,
    pub played: u32,
    pub points: u32,
    pub gd: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchHighlight {
    pub date: String,
    pub competition: String,
    pub club: String,
    pub opponent: String,
    pub is_home: bool,
    pub score: String,
    pub rating: f64,
    pub goals: u8,
    pub assists: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AchievementBadge {
    pub title: String,
    pub detail: String,
    pub unlocked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CareerMilestones {
    pub braces: u32,
    pub hat_tricks: u32,
    pub assist_doubles: u32,
    pub ga_games: u32,
    pub motm_tier_games: u32,
    pub best_scoring_streak: u32,
    pub current_scoring_streak: u32,
    pub best_ga_streak: u32,
    pub current_ga_streak: u32,
    pub best_win_streak: u32,
    pub best_unbeaten_streak: u32,
    pub highest_rating: Option<MatchHighlight>,
    pub most_goals_match: Option<MatchHighlight>,
    pub most_assists_match: Option<MatchHighlight>,
    pub most_ga_match: Option<MatchHighlight>,
    pub biggest_win: Option<MatchHighlight>,
    pub badges: Vec<AchievementBadge>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardPayload {
    pub last_synced_at: String,
    pub live: ParsedCareer,
    pub career_totals: CareerTotals,
    pub all_matches: Vec<PlayerMatch>,
    pub seasons: Vec<SeasonSummary>,
    pub transfers: Vec<TransferRecord>,
    pub history_points: Vec<SnapshotPoint>,
    pub ability_deltas: HashMap<String, i16>,
    pub trophies: Vec<TrophyRecord>,
    pub season_finishes: Vec<SeasonFinish>,
    pub milestones: CareerMilestones,
}

fn date_sort_key(raw: &str) -> (i32, u32, u32, &str) {
    let s = raw.trim();
    let sep = if s.contains('-') {
        '-'
    } else if s.contains('/') {
        '/'
    } else {
        return (0, 0, 0, s);
    };
    let parts: Vec<&str> = s.split(sep).collect();
    if parts.len() == 3 {
        let (a, b, c) = (parts[0], parts[1], parts[2]);
        if a.len() == 4 {
            let day_str = c.get(..2).unwrap_or(c);
            if let (Ok(y), Ok(m), Ok(d)) = (
                a.parse::<i32>(),
                b.parse::<u32>(),
                day_str.parse::<u32>(),
            ) {
                return (y, m, d, s);
            }
        } else if c.len() >= 4 {
            let yr_str = c.get(..4).unwrap_or(c);
            if let (Ok(p1), Ok(p2), Ok(y)) =
                (a.parse::<u32>(), b.parse::<u32>(), yr_str.parse::<i32>())
            {
                // Disambiguate when one side exceeds 12; default ambiguous dates to DD/MM/YYYY.
                let (m, d) = if p1 > 12 && p2 <= 12 {
                    (p2, p1)
                } else if p2 > 12 && p1 <= 12 {
                    (p1, p2)
                } else {
                    (p2, p1)
                };
                return (y, m, d, s);
            }
        }
    } else if parts.len() == 2 && parts[0].len() == 4 {
        if let (Ok(y), Ok(m)) = (parts[0].parse::<i32>(), parts[1].parse::<u32>()) {
            return (y, m, 0, s);
        }
    }
    (0, 0, 0, s)
}

fn open_db(db_path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("SQLite open error: {}", e))?;
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS matches (
            player_id     INTEGER NOT NULL,
            season        TEXT NOT NULL,
            match_date    TEXT NOT NULL,
            competition   TEXT NOT NULL,
            round         INTEGER NOT NULL,
            home_team     TEXT NOT NULL,
            away_team     TEXT NOT NULL,
            home_goals    INTEGER NOT NULL,
            away_goals    INTEGER NOT NULL,
            aet           INTEGER NOT NULL,
            pens_json     TEXT,
            player_team   TEXT NOT NULL,
            opponent      TEXT NOT NULL,
            is_home       INTEGER NOT NULL,
            result        TEXT NOT NULL,
            starter       INTEGER NOT NULL,
            minutes       INTEGER NOT NULL,
            rating        REAL NOT NULL,
            goals         INTEGER NOT NULL,
            assists       INTEGER NOT NULL,
            card          TEXT,
            pos_played    TEXT NOT NULL,
            PRIMARY KEY (player_id, match_date, home_team, away_team, competition)
        );

        CREATE TABLE IF NOT EXISTS snapshots (
            player_id      INTEGER NOT NULL,
            game_date      TEXT NOT NULL,
            synced_at      TEXT NOT NULL,
            club           TEXT NOT NULL,
            age            INTEGER,
            salary         INTEGER,
            market_value   INTEGER,
            abilities_json TEXT,
            PRIMARY KEY (player_id, game_date)
        );

        CREATE TABLE IF NOT EXISTS transfers (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            player_id  INTEGER NOT NULL,
            game_date  TEXT NOT NULL,
            from_club  TEXT NOT NULL,
            to_club    TEXT NOT NULL,
            salary     INTEGER,
            UNIQUE (player_id, game_date, from_club, to_club)
        );

        CREATE TABLE IF NOT EXISTS trophies (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            player_id   INTEGER NOT NULL,
            season      TEXT NOT NULL,
            title       TEXT NOT NULL,
            kind        TEXT NOT NULL,
            club        TEXT NOT NULL,
            notes       TEXT NOT NULL DEFAULT '',
            auto_logged INTEGER NOT NULL DEFAULT 0,
            UNIQUE (player_id, season, title, club)
        );

        CREATE TABLE IF NOT EXISTS dismissed_trophies (
            player_id  INTEGER NOT NULL,
            season     TEXT NOT NULL,
            title      TEXT NOT NULL,
            club       TEXT NOT NULL,
            PRIMARY KEY (player_id, season, title, club)
        );

        CREATE TABLE IF NOT EXISTS season_finishes (
            player_id    INTEGER NOT NULL,
            season       TEXT NOT NULL,
            league_name  TEXT NOT NULL,
            club         TEXT NOT NULL,
            position     INTEGER NOT NULL,
            teams_count  INTEGER NOT NULL,
            played       INTEGER NOT NULL,
            points       INTEGER NOT NULL,
            gd           INTEGER NOT NULL,
            PRIMARY KEY (player_id, season, league_name)
        );
        ",
    )
    .map_err(|e| format!("SQLite init error: {}", e))?;
    Ok(conn)
}

pub fn add_trophy(
    db_path: &Path,
    player_id: u32,
    season: &str,
    title: &str,
    kind: &str,
    club: &str,
    notes: &str,
) -> Result<(), String> {
    let title = title.trim();
    let season = season.trim();
    let kind = kind.trim();
    let club = club.trim();
    let notes = notes.trim();
    if title.is_empty() {
        return Err("Trophy or award title cannot be empty.".to_string());
    }
    let mut conn = open_db(db_path)?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("Failed to start trophy transaction: {}", e))?;
    let changed = tx
        .execute(
            "INSERT OR IGNORE INTO trophies (player_id, season, title, kind, club, notes, auto_logged)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0)",
            params![player_id as i64, season, title, kind, club, notes],
        )
        .map_err(|e| format!("Failed to add trophy: {}", e))?;
    if changed == 0 {
        return Err(format!(
            "'{}' ({} · {}) is already in the Trophy Cabinet.",
            title, season, club
        ));
    }
    tx.execute(
        "DELETE FROM dismissed_trophies
         WHERE player_id = ?1 AND season = ?2 AND title = ?3 AND club = ?4",
        params![player_id as i64, season, title, club],
    )
    .map_err(|e| format!("Failed to clear trophy dismissal: {}", e))?;
    tx.commit()
        .map_err(|e| format!("Failed to commit trophy: {}", e))?;
    Ok(())
}

pub fn delete_trophy(db_path: &Path, trophy_id: i64) -> Result<(), String> {
    let mut conn = open_db(db_path)?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("Failed to start delete transaction: {}", e))?;
    let existing: Option<(i64, String, String, String, i64)> = match tx.query_row(
        "SELECT player_id, season, title, club, auto_logged FROM trophies WHERE id = ?1",
        params![trophy_id],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
    ) {
        Ok(row) => Some(row),
        Err(rusqlite::Error::QueryReturnedNoRows) => None,
        Err(e) => return Err(format!("Failed to look up trophy: {}", e)),
    };

    if let Some((pid, season, title, club, auto_logged)) = existing {
        if auto_logged != 0 {
            tx.execute(
                "INSERT OR IGNORE INTO dismissed_trophies (player_id, season, title, club)
                 VALUES (?1, ?2, ?3, ?4)",
                params![pid, season, title, club],
            )
            .map_err(|e| format!("Failed to record dismissed trophy: {}", e))?;
        }
        tx.execute("DELETE FROM trophies WHERE id = ?1", params![trophy_id])
            .map_err(|e| format!("Failed to delete trophy: {}", e))?;
    }
    tx.commit()
        .map_err(|e| format!("Failed to commit trophy deletion: {}", e))?;
    Ok(())
}

fn to_highlight(m: &PlayerMatch) -> MatchHighlight {
    MatchHighlight {
        date: m.date.clone(),
        competition: m.competition.clone(),
        club: m.player_team.clone(),
        opponent: m.opponent.clone(),
        is_home: m.is_home,
        score: format!("{}-{}", m.home_goals, m.away_goals),
        rating: m.rating,
        goals: m.goals,
        assists: m.assists,
    }
}

fn compute_milestones(
    all_matches: &[PlayerMatch],
    totals: &CareerTotals,
    career: &ParsedCareer,
    trophies: &[TrophyRecord],
) -> CareerMilestones {
    let mut chrono_matches: Vec<&PlayerMatch> = all_matches.iter().collect();
    chrono_matches.sort_by(|a, b| date_sort_key(&a.date).cmp(&date_sort_key(&b.date)));

    let mut braces = 0u32;
    let mut hat_tricks = 0u32;
    let mut assist_doubles = 0u32;
    let mut ga_games = 0u32;
    let mut motm_tier_games = 0u32;

    let mut cur_score = 0u32;
    let mut best_score = 0u32;
    let mut cur_ga = 0u32;
    let mut best_ga = 0u32;
    let mut cur_win = 0u32;
    let mut best_win = 0u32;
    let mut cur_unbeaten = 0u32;
    let mut best_unbeaten = 0u32;

    let mut highest_rating: Option<&PlayerMatch> = None;
    let mut most_goals: Option<&PlayerMatch> = None;
    let mut most_assists: Option<&PlayerMatch> = None;
    let mut most_ga: Option<&PlayerMatch> = None;
    let mut biggest_win: Option<(&PlayerMatch, i32)> = None;

    let mut club_apps: HashMap<&str, u32> = HashMap::new();

    for &m in &chrono_matches {
        let is_national_team = career
            .national_team
            .as_deref()
            .map(|nt| !nt.is_empty() && m.player_team.eq_ignore_ascii_case(nt))
            .unwrap_or(false);
        if !is_national_team {
            *club_apps.entry(m.player_team.as_str()).or_insert(0) += 1;
        }

        if m.goals == 2 {
            braces += 1;
        }
        if m.goals >= 3 {
            hat_tricks += 1;
        }
        if m.assists >= 2 {
            assist_doubles += 1;
        }
        let ga = m.goals.saturating_add(m.assists);
        if ga >= 1 {
            ga_games += 1;
            cur_ga += 1;
            best_ga = best_ga.max(cur_ga);
        } else {
            cur_ga = 0;
        }

        if m.goals >= 1 {
            cur_score += 1;
            best_score = best_score.max(cur_score);
        } else {
            cur_score = 0;
        }

        if m.rating >= 8.0 {
            motm_tier_games += 1;
        }

        match m.result.as_str() {
            "W" => {
                cur_win += 1;
                best_win = best_win.max(cur_win);
                cur_unbeaten += 1;
                best_unbeaten = best_unbeaten.max(cur_unbeaten);
            }
            "D" => {
                cur_win = 0;
                cur_unbeaten += 1;
                best_unbeaten = best_unbeaten.max(cur_unbeaten);
            }
            _ => {
                cur_win = 0;
                cur_unbeaten = 0;
            }
        }

        if m.rating > 0.0
            && highest_rating
                .map(|b| m.rating > b.rating || (m.rating == b.rating && m.goals > b.goals))
                .unwrap_or(true)
        {
            highest_rating = Some(m);
        }

        if m.goals > 0
            && most_goals
                .map(|b| m.goals > b.goals || (m.goals == b.goals && m.rating > b.rating))
                .unwrap_or(true)
        {
            most_goals = Some(m);
        }

        if m.assists > 0
            && most_assists
                .map(|b| m.assists > b.assists || (m.assists == b.assists && m.rating > b.rating))
                .unwrap_or(true)
        {
            most_assists = Some(m);
        }

        if ga > 0
            && most_ga
                .map(|b| {
                    let bga = b.goals.saturating_add(b.assists);
                    ga > bga || (ga == bga && m.rating > b.rating)
                })
                .unwrap_or(true)
        {
            most_ga = Some(m);
        }

        let (my_g, opp_g) = if m.is_home {
            (m.home_goals as i32, m.away_goals as i32)
        } else {
            (m.away_goals as i32, m.home_goals as i32)
        };
        let margin = my_g - opp_g;
        if margin > 0
            && biggest_win
                .map(|(bm, bmargin)| {
                    let b_my_g = if bm.is_home {
                        bm.home_goals as i32
                    } else {
                        bm.away_goals as i32
                    };
                    margin > bmargin || (margin == bmargin && my_g > b_my_g)
                })
                .unwrap_or(true)
        {
            biggest_win = Some((m, margin));
        }
    }

    let max_single_club_apps = club_apps.values().copied().max().unwrap_or(0);
    let best_r = highest_rating.map(|m| m.rating).unwrap_or(0.0);
    let has_intl_debut = career
        .player
        .debuts
        .iter()
        .any(|d| d.kind.to_lowercase().contains("national"));
    let has_team_trophy = trophies.iter().any(|t| t.kind == "Team Trophy");
    let poty_winner = career
        .poty
        .iter()
        .any(|y| y.podium.first().map(|e| e.is_me).unwrap_or(false));
    let poty_podium = career
        .poty
        .iter()
        .any(|y| y.podium.iter().any(|e| e.is_me));

    let badges = vec![
        AchievementBadge {
            title: "Off the Mark".to_string(),
            detail: format!("{}/1 career goal", totals.goals.min(1)),
            unlocked: totals.goals >= 1,
        },
        AchievementBadge {
            title: "Goal Machine (25)".to_string(),
            detail: format!("{}/25 goals", totals.goals.min(25)),
            unlocked: totals.goals >= 25,
        },
        AchievementBadge {
            title: "Centurion Scorer (100)".to_string(),
            detail: format!("{}/100 goals", totals.goals.min(100)),
            unlocked: totals.goals >= 100,
        },
        AchievementBadge {
            title: "Playmaker (25 Assists)".to_string(),
            detail: format!("{}/25 assists", totals.assists.min(25)),
            unlocked: totals.assists >= 25,
        },
        AchievementBadge {
            title: "50 Appearances".to_string(),
            detail: format!("{}/50 matches", totals.apps.min(50)),
            unlocked: totals.apps >= 50,
        },
        AchievementBadge {
            title: "Club Centurion (100)".to_string(),
            detail: format!("{}/100 apps at one club", max_single_club_apps.min(100)),
            unlocked: max_single_club_apps >= 100,
        },
        AchievementBadge {
            title: "Match Ball (Hat-Trick)".to_string(),
            detail: format!("{} career hat-trick(s)", hat_tricks),
            unlocked: hat_tricks >= 1,
        },
        AchievementBadge {
            title: "Hot Streak (5+ Games)".to_string(),
            detail: format!("Best: {} in a row", best_score),
            unlocked: best_score >= 5,
        },
        AchievementBadge {
            title: "Masterclass (8.5+ Rating)".to_string(),
            detail: format!("Best rating: {:.1}", best_r),
            unlocked: best_r >= 8.5,
        },
        AchievementBadge {
            title: "International Cap".to_string(),
            detail: if has_intl_debut {
                "National team debut logged".to_string()
            } else {
                "Awaiting senior cap".to_string()
            },
            unlocked: has_intl_debut,
        },
        AchievementBadge {
            title: "Silverware Winner".to_string(),
            detail: if has_team_trophy {
                "Team trophy in cabinet".to_string()
            } else {
                "Win or log a team title".to_string()
            },
            unlocked: has_team_trophy,
        },
        AchievementBadge {
            title: "World's Best (POTY)".to_string(),
            detail: if poty_winner {
                "1st place World POTY".to_string()
            } else if poty_podium {
                "Top-3 POTY podium reached".to_string()
            } else {
                "Finish #1 in World POTY".to_string()
            },
            unlocked: poty_winner,
        },
    ];

    CareerMilestones {
        braces,
        hat_tricks,
        assist_doubles,
        ga_games,
        motm_tier_games,
        best_scoring_streak: best_score,
        current_scoring_streak: cur_score,
        best_ga_streak: best_ga,
        current_ga_streak: cur_ga,
        best_win_streak: best_win,
        best_unbeaten_streak: best_unbeaten,
        highest_rating: highest_rating.map(to_highlight),
        most_goals_match: most_goals.map(to_highlight),
        most_assists_match: most_assists.map(to_highlight),
        most_ga_match: most_ga.map(to_highlight),
        biggest_win: biggest_win.map(|(m, _)| to_highlight(m)),
        badges,
    }
}

pub fn sync_and_build_dashboard(
    db_path: &Path,
    career: ParsedCareer,
) -> Result<DashboardPayload, String> {
    let mut conn = open_db(db_path)?;
    let pid = career.player.id as i64;
    let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();

    // Find latest snapshot using date_sort_key so non-ISO formats sort accurately.
    let mut prev_snapshots: Vec<(String, String)> = Vec::new();
    {
        let mut stmt = conn
            .prepare("SELECT game_date, club FROM snapshots WHERE player_id = ?1")
            .map_err(|e| format!("Snapshot lookup prepare error: {}", e))?;
        let rows = stmt
            .query_map(params![pid], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(|e| format!("Snapshot lookup error: {}", e))?;
        for row in rows {
            prev_snapshots.push(row.map_err(|e| format!("Snapshot row error: {}", e))?);
        }
    }
    prev_snapshots.sort_by(|a, b| date_sort_key(&b.0).cmp(&date_sort_key(&a.0)));

    if let Some((old_date, old_club)) = prev_snapshots.first() {
        if !old_club.is_empty()
            && old_club != &career.club_name
            && date_sort_key(&career.game_date) >= date_sort_key(old_date)
        {
            conn.execute(
                "INSERT OR IGNORE INTO transfers (player_id, game_date, from_club, to_club, salary)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    pid,
                    career.game_date,
                    old_club,
                    career.club_name,
                    career.player.salary
                ],
            )
            .map_err(|e| format!("Failed to log transfer: {}", e))?;
        }
    }

    let abilities_json = career
        .player
        .profile
        .as_ref()
        .and_then(|p| serde_json::to_string(&p.abilities).ok());
    let age = career.player.profile.as_ref().map(|p| p.age as i64);
    let mv = career.player.profile.as_ref().and_then(|p| p.market_value);

    conn.execute(
        "INSERT OR REPLACE INTO snapshots
         (player_id, game_date, synced_at, club, age, salary, market_value, abilities_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            pid,
            career.game_date,
            now,
            career.club_name,
            age,
            career.player.salary,
            mv,
            abilities_json
        ],
    )
    .map_err(|e| format!("Failed to store snapshot: {}", e))?;

    // Archive current season league standing and auto-detect completed double round-robin title.
    if let (Some(lg_name), Some(my_row)) = (
        career.league_name.as_deref(),
        career.league_table.iter().find(|r| r.is_player_club),
    ) {
        let teams_count = career.league_table.len() as u32;
        let played = my_row.p;
        let pos = my_row.pos as u32;
        if played > 0 && teams_count >= 4 {
            conn.execute(
                "INSERT OR REPLACE INTO season_finishes
                 (player_id, season, league_name, club, position, teams_count, played, points, gd)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    pid,
                    career.season_label,
                    lg_name,
                    career.club_name,
                    pos as i64,
                    teams_count as i64,
                    played as i64,
                    my_row.pts as i64,
                    my_row.gd as i64
                ],
            )
            .map_err(|e| format!("Failed to archive season finish: {}", e))?;

            let has_upcoming_league = career
                .upcoming_matches
                .iter()
                .any(|u| u.competition == lg_name);
            let min_played = career
                .league_table
                .iter()
                .map(|r| r.p)
                .min()
                .unwrap_or(0);
            let expected_double_rr = teams_count.saturating_sub(1) * 2;
            if pos == 1
                && !has_upcoming_league
                && expected_double_rr > 0
                && min_played >= expected_double_rr
            {
                let title = format!("{} Champion", lg_name);
                let notes = format!(
                    "1st of {} ({} pts, GD {:+})",
                    teams_count, my_row.pts, my_row.gd
                );
                conn.execute(
                    "INSERT OR IGNORE INTO trophies
                     (player_id, season, title, kind, club, notes, auto_logged)
                     SELECT ?1, ?2, ?3, 'Team Trophy', ?4, ?5, 1
                     WHERE NOT EXISTS (
                         SELECT 1 FROM dismissed_trophies
                         WHERE player_id = ?1 AND season = ?2 AND title = ?3 AND club = ?4
                     )",
                    params![pid, career.season_label, title, career.club_name, notes],
                )
                .map_err(|e| format!("Failed to auto-log league title: {}", e))?;
            }
        }
    }

    // Auto-log World Player of the Year podium finishes (unless dismissed by the user).
    for yr in &career.poty {
        let season_str = yr.year.to_string();
        for (idx, e) in yr.podium.iter().enumerate() {
            if e.is_me {
                let title = match idx {
                    0 => "World Player of the Year (1st)".to_string(),
                    1 => "World Player of the Year (2nd)".to_string(),
                    _ => "World Player of the Year (3rd)".to_string(),
                };
                let notes = format!("{} votes", e.points);
                conn.execute(
                    "INSERT OR IGNORE INTO trophies
                     (player_id, season, title, kind, club, notes, auto_logged)
                     SELECT ?1, ?2, ?3, 'Individual Award', ?4, ?5, 1
                     WHERE NOT EXISTS (
                         SELECT 1 FROM dismissed_trophies
                         WHERE player_id = ?1 AND season = ?2 AND title = ?3 AND club = ?4
                     )",
                    params![pid, season_str, title, e.club, notes],
                )
                .map_err(|e| format!("Failed to auto-log POTY award: {}", e))?;
            }
        }
    }

    let tx = conn
        .transaction()
        .map_err(|e| format!("Transaction error: {}", e))?;
    {
        let mut stmt = tx
            .prepare(
                "INSERT OR REPLACE INTO matches (
                    player_id, season, match_date, competition, round,
                    home_team, away_team, home_goals, away_goals, aet, pens_json,
                    player_team, opponent, is_home, result, starter, minutes,
                    rating, goals, assists, card, pos_played
                 ) VALUES (
                    ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11,
                    ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22
                 )",
            )
            .map_err(|e| format!("Prepare error: {}", e))?;

        for m in &career.player_matches {
            let pens_json = m.pens.and_then(|p| serde_json::to_string(&p).ok());
            stmt.execute(params![
                pid,
                m.season,
                m.date,
                m.competition,
                m.round as i64,
                m.home_team,
                m.away_team,
                m.home_goals as i64,
                m.away_goals as i64,
                i64::from(m.aet),
                pens_json,
                m.player_team,
                m.opponent,
                i64::from(m.is_home),
                m.result,
                i64::from(m.starter),
                m.minutes as i64,
                m.rating,
                m.goals as i64,
                m.assists as i64,
                m.card,
                m.pos_played
            ])
            .map_err(|e| format!("Match insert error: {}", e))?;
        }
    }
    tx.commit().map_err(|e| format!("Commit error: {}", e))?;

    let mut all_matches = Vec::new();
    {
        let mut stmt = conn
            .prepare(
                "SELECT season, match_date, competition, round, home_team, away_team,
                        home_goals, away_goals, aet, pens_json, player_team, opponent,
                        is_home, result, starter, minutes, rating, goals, assists, card, pos_played
                 FROM matches WHERE player_id = ?1",
            )
            .map_err(|e| format!("Query error: {}", e))?;

        let rows = stmt
            .query_map(params![pid], |r| {
                let pens_str: Option<String> = r.get(9)?;
                let pens = pens_str.and_then(|s| serde_json::from_str::<[u8; 2]>(&s).ok());
                Ok(PlayerMatch {
                    season: r.get(0)?,
                    date: r.get(1)?,
                    competition: r.get(2)?,
                    round: r.get::<_, i64>(3)? as u8,
                    home_team: r.get(4)?,
                    away_team: r.get(5)?,
                    home_goals: r.get::<_, i64>(6)? as u8,
                    away_goals: r.get::<_, i64>(7)? as u8,
                    aet: r.get::<_, i64>(8)? != 0,
                    pens,
                    player_team: r.get(10)?,
                    opponent: r.get(11)?,
                    is_home: r.get::<_, i64>(12)? != 0,
                    result: r.get(13)?,
                    starter: r.get::<_, i64>(14)? != 0,
                    minutes: r.get::<_, i64>(15)? as u8,
                    rating: r.get(16)?,
                    goals: r.get::<_, i64>(17)? as u8,
                    assists: r.get::<_, i64>(18)? as u8,
                    card: r.get(19)?,
                    pos_played: r.get(20)?,
                })
            })
            .map_err(|e| format!("Query map error: {}", e))?;

        for row in rows {
            all_matches.push(row.map_err(|e| format!("Match row error: {}", e))?);
        }
    }
    all_matches.sort_by(|a, b| date_sort_key(&b.date).cmp(&date_sort_key(&a.date)));

    let mut totals = CareerTotals {
        apps: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        avg_rating: 0.0,
        yellow_cards: 0,
        red_cards: 0,
        wins: 0,
        draws: 0,
        losses: 0,
    };
    let mut rating_sum = 0.0f64;
    let mut rated_games = 0u32;
    let mut season_map: HashMap<(String, String), (SeasonSummary, f64, u32)> = HashMap::new();

    for m in &all_matches {
        totals.apps += 1;
        if m.starter {
            totals.starts += 1;
        }
        totals.minutes += m.minutes as u32;
        totals.goals += m.goals as u32;
        totals.assists += m.assists as u32;
        if m.rating > 0.0 {
            rating_sum += m.rating;
            rated_games += 1;
        }
        match m.card.as_deref() {
            Some("yellow") => totals.yellow_cards += 1,
            Some("red") | Some("second_yellow") => totals.red_cards += 1,
            _ => {}
        }
        match m.result.as_str() {
            "W" => totals.wins += 1,
            "D" => totals.draws += 1,
            _ => totals.losses += 1,
        }

        let entry = season_map
            .entry((m.season.clone(), m.player_team.clone()))
            .or_insert_with(|| {
                (
                    SeasonSummary {
                        season: m.season.clone(),
                        club: m.player_team.clone(),
                        apps: 0,
                        starts: 0,
                        minutes: 0,
                        goals: 0,
                        assists: 0,
                        avg_rating: 0.0,
                        yellow_cards: 0,
                        red_cards: 0,
                    },
                    0.0,
                    0,
                )
            });
        entry.0.apps += 1;
        if m.starter {
            entry.0.starts += 1;
        }
        entry.0.minutes += m.minutes as u32;
        entry.0.goals += m.goals as u32;
        entry.0.assists += m.assists as u32;
        if m.rating > 0.0 {
            entry.1 += m.rating;
            entry.2 += 1;
        }
        match m.card.as_deref() {
            Some("yellow") => entry.0.yellow_cards += 1,
            Some("red") | Some("second_yellow") => entry.0.red_cards += 1,
            _ => {}
        }
    }

    if rated_games > 0 {
        totals.avg_rating = (rating_sum / rated_games as f64 * 100.0).round() / 100.0;
    }

    let mut seasons: Vec<SeasonSummary> = season_map
        .into_values()
        .map(|(mut s, rsum, rcnt)| {
            if rcnt > 0 {
                s.avg_rating = (rsum / rcnt as f64 * 100.0).round() / 100.0;
            }
            s
        })
        .collect();
    seasons.sort_by(|a, b| b.season.cmp(&a.season).then(b.apps.cmp(&a.apps)));

    let mut transfers = Vec::new();
    {
        let mut stmt = conn
            .prepare(
                "SELECT game_date, from_club, to_club, salary
                 FROM transfers WHERE player_id = ?1",
            )
            .map_err(|e| format!("Transfer query error: {}", e))?;
        let rows = stmt
            .query_map(params![pid], |r| {
                Ok(TransferRecord {
                    game_date: r.get(0)?,
                    from_club: r.get(1)?,
                    to_club: r.get(2)?,
                    salary: r.get(3)?,
                })
            })
            .map_err(|e| format!("Transfer map error: {}", e))?;
        for row in rows {
            transfers.push(row.map_err(|e| format!("Transfer row error: {}", e))?);
        }
    }
    transfers.sort_by(|a, b| date_sort_key(&b.game_date).cmp(&date_sort_key(&a.game_date)));

    let mut raw_snapshots: Vec<(SnapshotPoint, Option<String>)> = Vec::new();
    {
        let mut stmt = conn
            .prepare(
                "SELECT game_date, club, age, salary, market_value, abilities_json
                 FROM snapshots WHERE player_id = ?1",
            )
            .map_err(|e| format!("Snapshot query error: {}", e))?;
        let rows = stmt
            .query_map(params![pid], |r| {
                let ab_str: Option<String> = r.get(5)?;
                Ok((
                    SnapshotPoint {
                        game_date: r.get(0)?,
                        club: r.get(1)?,
                        age: r.get::<_, Option<i64>>(2)?.map(|v| v as u8),
                        salary: r.get(3)?,
                        market_value: r.get(4)?,
                    },
                    ab_str,
                ))
            })
            .map_err(|e| format!("Snapshot map error: {}", e))?;
        for row in rows {
            raw_snapshots.push(row.map_err(|e| format!("Snapshot row error: {}", e))?);
        }
    }
    raw_snapshots.sort_by(|a, b| date_sort_key(&a.0.game_date).cmp(&date_sort_key(&b.0.game_date)));

    let mut history_points = Vec::with_capacity(raw_snapshots.len());
    let mut first_abilities: Option<HashMap<String, u8>> = None;
    for (pt, ab_str) in raw_snapshots {
        if first_abilities.is_none() {
            if let Some(s) = ab_str {
                first_abilities = serde_json::from_str(&s).ok();
            }
        }
        history_points.push(pt);
    }

    let mut ability_deltas = HashMap::new();
    if let (Some(first), Some(curr)) = (
        first_abilities,
        career.player.profile.as_ref().map(|p| &p.abilities),
    ) {
        for (k, &v) in curr {
            if let Some(&old) = first.get(k) {
                let diff = v as i16 - old as i16;
                if diff != 0 {
                    ability_deltas.insert(k.clone(), diff);
                }
            }
        }
    }

    let mut trophies = Vec::new();
    {
        let mut stmt = conn
            .prepare(
                "SELECT id, season, title, kind, club, notes, auto_logged
                 FROM trophies WHERE player_id = ?1 ORDER BY season DESC, id DESC",
            )
            .map_err(|e| format!("Trophy query error: {}", e))?;
        let rows = stmt
            .query_map(params![pid], |r| {
                Ok(TrophyRecord {
                    id: r.get(0)?,
                    season: r.get(1)?,
                    title: r.get(2)?,
                    kind: r.get(3)?,
                    club: r.get(4)?,
                    notes: r.get(5)?,
                    auto_logged: r.get::<_, i64>(6)? != 0,
                })
            })
            .map_err(|e| format!("Trophy map error: {}", e))?;
        for row in rows {
            trophies.push(row.map_err(|e| format!("Trophy row error: {}", e))?);
        }
    }

    let mut season_finishes = Vec::new();
    {
        let mut stmt = conn
            .prepare(
                "SELECT season, league_name, club, position, teams_count, played, points, gd
                 FROM season_finishes WHERE player_id = ?1 ORDER BY season DESC",
            )
            .map_err(|e| format!("Season finishes query error: {}", e))?;
        let rows = stmt
            .query_map(params![pid], |r| {
                Ok(SeasonFinish {
                    season: r.get(0)?,
                    league_name: r.get(1)?,
                    club: r.get(2)?,
                    position: r.get::<_, i64>(3)? as u32,
                    teams_count: r.get::<_, i64>(4)? as u32,
                    played: r.get::<_, i64>(5)? as u32,
                    points: r.get::<_, i64>(6)? as u32,
                    gd: r.get::<_, i64>(7)? as i32,
                })
            })
            .map_err(|e| format!("Season finishes map error: {}", e))?;
        for row in rows {
            season_finishes.push(row.map_err(|e| format!("Season finish row error: {}", e))?);
        }
    }

    let milestones = compute_milestones(&all_matches, &totals, &career, &trophies);

    Ok(DashboardPayload {
        last_synced_at: now,
        live: career,
        career_totals: totals,
        all_matches,
        seasons,
        transfers,
        history_points,
        ability_deltas,
        trophies,
        season_finishes,
        milestones,
    })
}
