use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

const TEAM_STRIDE: usize = 0x690;
const COACH_STRIDE: usize = 0x258;
const COMP_STRIDE: usize = 0x314;
const MATCH_STRIDE: usize = 0x254;
const SLOTS_PER_SIDE: usize = 17;

const STD_COACH: usize = 0x133A38;
const STD_COMP: usize = 0x1F1DFE;
const STD_MATCH: usize = 0x329B08;
const STD_MATCH_COUNT: usize = 13001;
const STD_PLAYER: usize = 0xB7E2C4;
const STD_CAREER_START: usize = 0x10C0078;

const PLAYER_CLUB_DELTA: usize = 0xB7E3C0 - 0xB7E2C4; // 0xFC
const LAST_MATCH_DELTA: usize = 0xBE6388 - 0xB7E2C4; // 0x680C4
const LAST_MATCH_SPAN: usize = 0x2000;
const POTY_DELTA: usize = 0xBEE290 - 0xB7E2C4; // 0x6FFCC
const POTY_STRIDE: usize = 0x17D8;

const OFFER_MARKER: [u8; 16] = [
    0x74, 0x45, 0x07, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];
const OFFER_SEARCH_FROM: usize = 0x1000000;
const OFFER_STRIDE: usize = 0x30;
const NEGO_FROM_OFFERS: usize = 0xD5B8;
const NEGO_SIZE: usize = 0x3C;
const DEADLINES_OFF: usize = 0x57F70;
const INTERESTS_FROM_OFFERS: usize = 0x56294;
const INTEREST_SIZE: usize = 0x2C;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedCareer {
    pub game_version: String,
    pub game_date: String,
    pub season_label: String,
    pub layout_standard: bool,
    pub player: PlayerInfo,
    pub club_name: String,
    pub club_coach: Option<String>,
    pub club_stadium: Option<String>,
    pub national_team: Option<String>,
    pub league_name: Option<String>,
    pub player_matches: Vec<PlayerMatch>,
    pub upcoming_matches: Vec<UpcomingMatch>,
    pub league_table: Vec<TableRow>,
    pub last_match_goals: Vec<GoalEvent>,
    pub offers: Vec<ContractOffer>,
    pub interests: Vec<ClubInterest>,
    pub poty: Vec<PotyYear>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayerInfo {
    pub id: u32,
    pub name: String,
    pub nationality: Option<String>,
    pub contract_until: Option<String>,
    pub salary: Option<i64>,
    pub career_start: Option<String>,
    pub first_club: Option<String>,
    pub previous_club: Option<String>,
    pub joined_club: Option<String>,
    pub debuts: Vec<DebutRecord>,
    pub profile: Option<PlayerProfile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DebutRecord {
    pub kind: String,
    pub date: String,
    pub competition: Option<String>,
    pub team: Option<String>,
    pub opponent: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayerProfile {
    pub height: u8,
    pub weight: u8,
    pub age: u8,
    pub strong_foot: String,
    pub position: String,
    pub playing_style: Option<String>,
    pub form_arrow: String,
    pub form_arrow_level: u8,
    pub unavailable_days: u8,
    pub affection: u8,
    pub team_role: Option<String>,
    pub transfer_listed: bool,
    pub loan_listed: bool,
    pub market_value: Option<i64>,
    pub suspended_matches: u16,
    pub abilities: HashMap<String, u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayerMatch {
    pub season: String,
    pub date: String,
    pub competition: String,
    pub round: u8,
    pub home_team: String,
    pub away_team: String,
    pub home_goals: u8,
    pub away_goals: u8,
    pub aet: bool,
    pub pens: Option<[u8; 2]>,
    pub player_team: String,
    pub opponent: String,
    pub is_home: bool,
    pub result: String, // W, D, L
    pub starter: bool,
    pub minutes: u8,
    pub rating: f64,
    pub goals: u8,
    pub assists: u8,
    pub card: Option<String>,
    pub pos_played: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpcomingMatch {
    pub date: String,
    pub competition: String,
    pub home_team: String,
    pub away_team: String,
    pub is_home: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableRow {
    pub pos: usize,
    pub team: String,
    pub is_player_club: bool,
    pub p: u32,
    pub w: u32,
    pub d: u32,
    pub l: u32,
    pub gf: u32,
    pub ga: u32,
    pub gd: i32,
    pub pts: u32,
    pub form: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoalEvent {
    pub minute: u32,
    pub scorer_id: u32,
    pub assist_id: Option<u32>,
    pub is_player_goal: bool,
    pub is_player_assist: bool,
    pub distance_m: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContractOffer {
    pub club: String,
    pub status: String,
    pub salary: i64,
    pub contract_until: Option<String>,
    pub deadline: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClubInterest {
    pub club: String,
    pub since: Option<String>,
    pub valuation: i64,
    pub offer_made: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PotyYear {
    pub year: u32,
    pub podium: Vec<PotyEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PotyEntry {
    pub player_id: u32,
    pub is_me: bool,
    pub club: String,
    pub points: u32,
}

struct Layout {
    standard: bool,
    player: usize,
    coach: Option<usize>,
    comp: Option<usize>,
    match_off: Option<usize>,
    match_count: usize,
    match_capacity: usize,
    career_start: Option<usize>,
}

#[derive(Clone)]
struct Team {
    team_ref: u32,
    name: String,
    stadium: Option<String>,
    coach: Option<String>,
}

struct RawSheetEntry {
    player_id: u32,
    starter: bool,
    pos: u8,
    minutes: u8,
    rating_raw: u8,
    goals: u8,
    assists: u8,
    card: Option<String>,
}

struct RawMatch {
    key: usize,
    date: String,
    hour: u32,
    comp_id: u16,
    comp_name: String,
    round: u8,
    home_ref: u32,
    away_ref: u32,
    played: bool,
    score: [u8; 2],
    aet: bool,
    pens: Option<[u8; 2]>,
    home_lineup: Vec<RawSheetEntry>,
    away_lineup: Vec<RawSheetEntry>,
}

fn u16_le(d: &[u8], o: usize) -> Option<u16> {
    if o + 2 <= d.len() {
        Some(u16::from_le_bytes([d[o], d[o + 1]]))
    } else {
        None
    }
}

fn u32_le(d: &[u8], o: usize) -> Option<u32> {
    if o + 4 <= d.len() {
        Some(u32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]))
    } else {
        None
    }
}

fn i32_le(d: &[u8], o: usize) -> Option<i32> {
    if o + 4 <= d.len() {
        Some(i32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]))
    } else {
        None
    }
}

fn f32_le(d: &[u8], o: usize) -> Option<f32> {
    if o + 4 <= d.len() {
        Some(f32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]))
    } else {
        None
    }
}

fn cstr(d: &[u8], start: usize, max_len: usize) -> String {
    if start >= d.len() {
        return String::new();
    }
    let slice = &d[start..(start + max_len).min(d.len())];
    let end = slice.iter().position(|&b| b == 0).unwrap_or(slice.len());
    String::from_utf8_lossy(&slice[..end]).trim().to_string()
}

fn is_date(d: &[u8], o: usize) -> bool {
    if o + 4 > d.len() {
        return false;
    }
    let y = u16::from_le_bytes([d[o], d[o + 1]]);
    let m = d[o + 2];
    let day = d[o + 3];
    (1990..=2100).contains(&y) && (1..=12).contains(&m) && (1..=31).contains(&day)
}

fn read_date(d: &[u8], o: usize) -> Option<String> {
    if !is_date(d, o) {
        return None;
    }
    let y = u16::from_le_bytes([d[o], d[o + 1]]);
    Some(format!("{:04}-{:02}-{:02}", y, d[o + 2], d[o + 3]))
}

fn printable(d: &[u8], o: usize) -> bool {
    o < d.len() && d[o] >= 0x21 && d[o] < 0xF8
}

fn player_id_ok(id: u32) -> bool {
    (1000..4_000_000).contains(&id)
        || (id >= 0x8000_0000 && id.wrapping_sub(0x8000_0000) < 4_000_000)
}

fn find_bytes(haystack: &[u8], needle: &[u8], from: usize) -> Option<usize> {
    if needle.is_empty() || from >= haystack.len() || needle.len() > haystack.len() - from {
        return None;
    }
    haystack[from..]
        .windows(needle.len())
        .position(|w| w == needle)
        .map(|pos| from + pos)
}

fn pretty_name(raw: &str) -> String {
    let s = raw.trim();
    if s.is_empty() {
        return String::new();
    }
    let has_upper = s.chars().any(|c| c.is_uppercase());
    let has_lower = s.chars().any(|c| c.is_lowercase());
    if !has_upper || has_lower {
        return s.to_string();
    }
    const ABBR: &[&str] = &[
        "AS", "AC", "OL", "OM", "US", "AZ", "AEK", "AFC", "CA", "SE", "EC", "IF", "IK", "UD", "CD",
        "AD", "AA", "OGC", "AJ", "SL", "UC", "RB", "FC", "SC", "CF", "SD", "RC", "PSG", "II", "III",
    ];
    const PARTICLES: &[&str] = &["DE", "DU", "DES", "LA", "LE", "LES", "DI", "DA", "DEL", "VAN", "VON"];

    s.split_whitespace()
        .enumerate()
        .map(|(idx, word)| {
            let clean = word.trim_end_matches('.');
            if word.ends_with('.') && clean.len() <= 2 {
                return word.to_string();
            }
            if idx > 0 && PARTICLES.contains(&clean) {
                return word.to_lowercase();
            }
            if ABBR.contains(&clean) {
                return word.to_string();
            }
            let mut chars = word.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first, chars.as_str().to_lowercase()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

struct DescInfo {
    raw_player: Option<String>,
    league: Option<String>,
    date_options: Vec<String>,
}

fn parse_description(desc: &[u8]) -> DescInfo {
    let text = String::from_utf8_lossy(desc);
    let parts: Vec<String> = text
        .split(|c| c == '\0' || c == '\n' || c == '\r')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();

    let raw_player = parts.get(1).cloned();
    let league = parts.get(2).and_then(|s| {
        let mut split = s.splitn(2, " / ");
        let _club = split.next();
        split.next().map(|l| l.trim().to_string())
    });

    let mut date_options = Vec::new();
    if let Some(dstr) = parts.get(3) {
        let nums: Vec<u32> = dstr
            .split(|c: char| !c.is_ascii_digit())
            .filter(|s| !s.is_empty())
            .filter_map(|s| s.parse::<u32>().ok())
            .collect();
        if nums.len() >= 3 {
            let valid = |y: u32, m: u32, d: u32| -> Option<String> {
                if (1990..=2200).contains(&y)
                    && NaiveDate::from_ymd_opt(y as i32, m, d).is_some()
                {
                    Some(format!("{:04}-{:02}-{:02}", y, m, d))
                } else {
                    None
                }
            };
            let norm_y = |y: u32| if y < 100 { 2000 + y } else { y };
            if nums[0] >= 1000 {
                if let Some(iso) = valid(nums[0], nums[1], nums[2]) {
                    date_options.push(iso);
                }
            } else {
                if let Some(iso) = valid(norm_y(nums[2]), nums[1], nums[0]) {
                    date_options.push(iso);
                }
                if let Some(iso) = valid(norm_y(nums[2]), nums[0], nums[1]) {
                    if !date_options.contains(&iso) {
                        date_options.push(iso);
                    }
                }
            }
        }
    }

    DescInfo {
        raw_player,
        league,
        date_options,
    }
}

fn detect_layout(d: &[u8], raw_player_name: Option<&str>) -> Result<Layout, String> {
    let std_fits = STD_CAREER_START + 0x20 <= d.len()
        && u32_le(d, STD_PLAYER).map(player_id_ok).unwrap_or(false)
        && raw_player_name
            .map(|n| cstr(d, STD_PLAYER + 8, 61).eq_ignore_ascii_case(n.trim()))
            .unwrap_or(true)
        && printable(d, STD_COMP)
        && is_date(d, STD_MATCH)
        && u32_le(d, STD_COACH - 8) == Some(0);

    if std_fits {
        return Ok(Layout {
            standard: true,
            player: STD_PLAYER,
            coach: Some(STD_COACH),
            comp: Some(STD_COMP),
            match_off: Some(STD_MATCH),
            match_count: STD_MATCH_COUNT,
            match_capacity: STD_MATCH_COUNT,
            career_start: Some(STD_CAREER_START),
        });
    }

    // Dynamic layout scan for FL27 / FL Mod Studio / GigaPack enlarged saves
    let player = raw_player_name
        .and_then(|name| {
            let mut needle = name.trim().as_bytes().to_vec();
            needle.push(0);
            let mut pos = 0;
            while let Some(i) = find_bytes(d, &needle, pos) {
                if i >= 8 && u32_le(d, i - 8).map(player_id_ok).unwrap_or(false) {
                    return Some(i - 8);
                }
                pos = i + 1;
            }
            None
        })
        .ok_or_else(|| {
            "Could not locate player record inside enlarged/modded BL save.".to_string()
        })?;

    // Find coach table: 40 consecutive slots 0, 1, 2...
    let mut coach = None;
    let mut o = 8usize;
    while o + COACH_STRIDE * 40 < d.len() {
        if u32_le(d, o - 8) == Some(0) && u32_le(d, o + COACH_STRIDE - 8) == Some(1) {
            let mut k = 2usize;
            while k < 40 && u32_le(d, o + COACH_STRIDE * k - 8) == Some(k as u32) {
                k += 1;
            }
            if k == 40 {
                coach = Some(o);
                break;
            }
        }
        o += 2;
    }

    // Find competition table
    let mut comp = None;
    let mut o = 2usize;
    while o + COMP_STRIDE * 30 < d.len() {
        if printable(d, o) && u16_le(d, o - 2).unwrap_or(0xFFFF) < 0x1000 {
            let mut k = 1usize;
            while k < 30
                && printable(d, o + COMP_STRIDE * k)
                && u16_le(d, o + COMP_STRIDE * k - 2).unwrap_or(0xFFFF) < 0x1000
            {
                k += 1;
            }
            if k == 30 {
                let mut start = o;
                while start >= COMP_STRIDE + 2 && printable(d, start - COMP_STRIDE) {
                    start -= COMP_STRIDE;
                }
                comp = Some(start);
                break;
            }
        }
        o += 2;
    }

    // Find match table
    let mut best_match: Option<(usize, usize)> = None;
    let mut o = 0usize;
    while o + MATCH_STRIDE * 50 < d.len() {
        if is_date(d, o) {
            let mut k = 1usize;
            while is_date(d, o + MATCH_STRIDE * k) {
                k += 1;
            }
            if k >= 50 {
                if best_match.map(|(_, bk)| k > bk).unwrap_or(true) {
                    best_match = Some((o, k));
                }
                o += MATCH_STRIDE * k;
                continue;
            }
        }
        o += 2;
    }

    let (match_off, match_count, match_capacity) = if let Some((start, _)) = best_match {
        let mut count = 0usize;
        let mut empty = 0usize;
        let mut i = 0usize;
        while start + MATCH_STRIDE * (i + 1) <= d.len() && empty < 512 {
            if is_date(d, start + MATCH_STRIDE * i) {
                count = i + 1;
                empty = 0;
            } else {
                empty += 1;
            }
            i += 1;
        }
        (Some(start), count, (d.len() - start) / MATCH_STRIDE)
    } else {
        (None, 0, 0)
    };

    let pid = u32_le(d, player).unwrap_or(0);
    let mut career_start = None;
    let mut o = player;
    while o + 0x20 <= d.len() {
        if u32_le(d, o + 0x1C) == Some(pid) && is_date(d, o + 4) {
            career_start = Some(o);
            break;
        }
        o += 4;
    }

    Ok(Layout {
        standard: false,
        player,
        coach,
        comp,
        match_off,
        match_count,
        match_capacity,
        career_start,
    })
}

fn bits(d: &[u8], off: usize, bit: u32, len: u32) -> u8 {
    let mut v = 0u32;
    for i in 0..4 {
        if off + i < d.len() {
            v |= (d[off + i] as u32) << (i * 8);
        }
    }
    ((v >> bit) & ((1u32 << len) - 1)) as u8
}

fn read_player_profile(d: &[u8], player_id_off: usize) -> Option<PlayerProfile> {
    if player_id_off < 48 || player_id_off - 48 + 376 > d.len() {
        return None;
    }
    let o = player_id_off - 48;
    const ABILITIES: &[(&str, usize, u32)] = &[
        ("Offensive Awareness", 3, 0),
        ("Ball Control", 6, 5),
        ("Dribbling", 5, 6),
        ("Tight Possession", 8, 0),
        ("Low Pass", 9, 6),
        ("Lofted Pass", 10, 5),
        ("Finishing", 8, 7),
        ("Heading", 12, 0),
        ("Place Kicking", 14, 5),
        ("Curl", 16, 0),
        ("Speed", 20, 7),
        ("Acceleration", 24, 7),
        ("Kicking Power", 24, 0),
        ("Jump", 25, 6),
        ("Physical Contact", 21, 6),
        ("Balance", 22, 5),
        ("Stamina", 26, 5),
        ("Defensive Awareness", 4, 0),
        ("Ball Winning", 12, 7),
        ("Aggression", 13, 6),
        ("GK Awareness", 4, 7),
        ("GK Catching", 16, 7),
        ("GK Clearing", 17, 6),
        ("GK Reflexes", 18, 5),
        ("GK Reach", 20, 0),
    ];
    const POSITIONS: &[&str] = &[
        "GK", "CB", "LB", "RB", "DMF", "CMF", "LMF", "RMF", "AMF", "LWF", "RWF", "SS", "CF",
    ];
    const STYLES: &[&str] = &[
        "", "Goal Poacher", "Dummy Runner", "Fox in the Box", "Prolific Winger", "Classic No. 10",
        "Hole Player", "Box-to-Box", "Anchor Man", "The Destroyer", "Extra Frontman",
        "Offensive Full-back", "Defensive Full-back", "Target Man", "Creative Playmaker",
        "Build Up", "Offensive Goalkeeper", "Defensive Goalkeeper", "Roaming Flank",
        "Cross Specialist", "Orchestrator", "Full-back Finisher",
    ];
    const ROLES: &[&str] = &[
        "", "Youth Prospect", "Protégé", "Team Player", "Playmaker", "Star Player", "Leader",
        "General", "Creator", "Maestro", "Workhorse", "Smart Player", "Fighter", "Key Player",
        "Superstar", "Hero", "Virtuoso", "Conductor", "Bandiera", "Legend", "Rising Star",
        "Bad Boy", "Risk Taker",
    ];
    const ARROWS: &[&str] = &["Very Poor", "Poor", "Normal", "Good", "Top Form"];

    let mut abilities = HashMap::new();
    let mut field_ok = true;
    for &(name, off, bit) in ABILITIES {
        let val = bits(d, o + off, bit, 7);
        if !name.starts_with("GK") && !(25..=99).contains(&val) {
            field_ok = false;
        }
        abilities.insert(name.to_string(), val);
    }

    let height = d[o];
    let weight = d[o + 1];
    let age = bits(d, o + 28, 0, 6);
    if !(140..=215).contains(&height)
        || !(45..=130).contains(&weight)
        || !(15..=45).contains(&age)
        || !field_ok
    {
        return None;
    }

    let pos_idx = bits(d, o + 7, 4, 4) as usize;
    let style_idx = bits(d, o + 29, 3, 5) as usize;
    let role_idx = bits(d, o + 336, 0, 5) as usize;
    let arrow_lvl = bits(d, o + 327, 0, 3);
    let mv = i32_le(d, o + 372).unwrap_or(0);
    let susp = u16_le(d, player_id_off + 0xCE)
        .map(|v| if v & 0x8000 != 0 { (v & 0x3800) >> 11 } else { 0 })
        .unwrap_or(0);

    Some(PlayerProfile {
        height,
        weight,
        age,
        strong_foot: if bits(d, o + 3, 7, 1) == 1 {
            "Left".to_string()
        } else {
            "Right".to_string()
        },
        position: POSITIONS.get(pos_idx).copied().unwrap_or("??").to_string(),
        playing_style: STYLES
            .get(style_idx)
            .copied()
            .filter(|s| !s.is_empty())
            .map(String::from),
        form_arrow: ARROWS
            .get(arrow_lvl as usize)
            .copied()
            .unwrap_or("Normal")
            .to_string(),
        form_arrow_level: arrow_lvl,
        unavailable_days: d[o + 328],
        affection: d[o + 318],
        team_role: ROLES
            .get(role_idx)
            .copied()
            .filter(|s| !s.is_empty())
            .map(String::from),
        transfer_listed: bits(d, o + 330, 1, 1) == 1,
        loan_listed: bits(d, o + 330, 2, 1) == 1,
        market_value: if mv > 0 { Some(mv as i64 * 100) } else { None },
        suspended_matches: susp,
        abilities,
    })
}

fn read_teams(d: &[u8], layout: &Layout) -> HashMap<u32, Team> {
    let mut teams = HashMap::new();
    for k in 0..0x4000usize {
        let o = TEAM_STRIDE * k;
        if o + 0x9A > d.len() || d[o + 0x54] == 0 || d[o + 0x54] == 0xFF {
            break;
        }
        let team_ref = match u32_le(d, o + 0x50) {
            Some(r) => r,
            None => break,
        };
        if k >= 4096 && ((team_ref & 0x3FFF) as usize) != k {
            break;
        }
        let slot = (team_ref & 0x3FFF) as usize;
        let coach = layout.coach.and_then(|base| {
            let c = base + COACH_STRIDE * slot;
            if c >= 8 && c + 0x40 < d.len() && u32_le(d, c - 8) == Some(slot as u32) {
                let s = pretty_name(&cstr(d, c, 0x40));
                if s.is_empty() { None } else { Some(s) }
            } else {
                None
            }
        });
        let stadium_raw = cstr(d, o + 0xA0, 0x80);
        teams.insert(
            team_ref,
            Team {
                team_ref,
                name: pretty_name(&cstr(d, o + 0x54, 0x46)),
                stadium: if stadium_raw.is_empty() { None } else { Some(stadium_raw) },
                coach,
            },
        );
    }
    teams
}

fn read_competitions(d: &[u8], layout: &Layout) -> HashMap<u16, String> {
    let mut comps = HashMap::new();
    let Some(base) = layout.comp else { return comps };
    for k in 0..4096usize {
        let o = base + k * COMP_STRIDE;
        if o + 0x80 > d.len() {
            break;
        }
        if d[o] == 0 {
            continue;
        }
        if d[o] < 0x20 || d[o] >= 0xF8 {
            break;
        }
        if let Some(id) = u16_le(d, o - 2) {
            comps.entry(id).or_insert_with(|| cstr(d, o, 0x46));
        }
    }
    comps
}

fn read_lineup(d: &[u8], o: usize) -> Vec<RawSheetEntry> {
    let mut out = Vec::new();
    for k in 0..SLOTS_PER_SIDE {
        let e = o + 16 * k;
        let (Some(slot), Some(pid), Some(events), Some(packed)) = (
            u32_le(d, e),
            u32_le(d, e + 4),
            u32_le(d, e + 8),
            u32_le(d, e + 12),
        ) else {
            break;
        };
        if slot == 0xFFFF || pid == 0 {
            continue;
        }
        let card = if (packed >> 23) != 0 {
            None
        } else {
            let c = (packed >> 18) & 7;
            if (c & 1) != 0 {
                Some(if (c & 4) != 0 { "second_yellow" } else { "red" }.to_string())
            } else if (c & 2) != 0 {
                Some("yellow".to_string())
            } else {
                None
            }
        };
        out.push(RawSheetEntry {
            player_id: pid,
            starter: ((packed >> 21) & 1) == 1,
            pos: ((packed >> 14) & 0xF) as u8,
            minutes: (packed & 0x7F) as u8,
            rating_raw: ((packed >> 7) & 0x7F) as u8,
            goals: (events & 0xFF) as u8,
            assists: ((events >> 8) & 0xFF) as u8,
            card,
        });
    }
    out
}

fn match_pos_label(code: u8) -> &'static str {
    match code {
        0 => "GK",
        1 => "CB",
        2 => "FB",
        3 => "DMF",
        4 => "CMF",
        5 => "WM",
        6 => "AMF",
        7 => "SS",
        8 => "WF",
        9 => "CF",
        _ => "SUB",
    }
}

fn read_matches(
    d: &[u8],
    teams: &HashMap<u32, Team>,
    comps: &HashMap<u16, String>,
    layout: &Layout,
) -> Vec<RawMatch> {
    let Some(base) = layout.match_off else {
        return Vec::new();
    };
    let end = if layout.standard {
        layout.match_count
    } else {
        layout.match_count.max(layout.match_capacity)
    };

    let mut matches = Vec::new();
    for i in 0..end {
        let o = base + i * MATCH_STRIDE;
        if o < 4 || o + MATCH_STRIDE > d.len() {
            break;
        }
        let year = u16_le(d, o).unwrap_or(0);
        if !(2000..=2100).contains(&year) {
            continue;
        }
        let comp = u32_le(d, o - 4).unwrap_or(0);
        let comp_id = (comp & 0xFFFF) as u16;
        let home_ref = u32_le(d, o + 0x0C).unwrap_or(0);
        let away_ref = u32_le(d, o + 0x10).unwrap_or(0);

        if i >= layout.match_count {
            let valid = (1..=12).contains(&d[o + 2])
                && (1..=31).contains(&d[o + 3])
                && home_ref != away_ref
                && teams.contains_key(&home_ref)
                && teams.contains_key(&away_ref)
                && comps.contains_key(&comp_id);
            if !valid {
                continue;
            }
        }

        let home_lineup = read_lineup(d, o + 0x1C);
        let away_lineup = read_lineup(d, o + 0x1C + 16 * SLOTS_PER_SIDE);
        let played = home_lineup.len() >= 7 && away_lineup.len() >= 7;
        let (score, aet, pens) = if played {
            let ext = [d[o + 0x15], d[o + 0x18]];
            let p = [d[o + 0x16], d[o + 0x19]];
            (
                [d[o + 0x14].saturating_add(ext[0]), d[o + 0x17].saturating_add(ext[1])],
                ext[0] > 0 || ext[1] > 0,
                if p[0] > 0 || p[1] > 0 { Some(p) } else { None },
            )
        } else {
            ([0, 0], false, None)
        };

        matches.push(RawMatch {
            key: i,
            date: format!("{:04}-{:02}-{:02}", year, d[o + 2], d[o + 3]),
            hour: u32_le(d, o + 8).unwrap_or(0),
            comp_id,
            comp_name: comps
                .get(&comp_id)
                .cloned()
                .unwrap_or_else(|| format!("Competition #{}", comp_id)),
            round: ((comp >> 16) & 0xFF) as u8,
            home_ref,
            away_ref,
            played,
            score,
            aet,
            pens,
            home_lineup,
            away_lineup,
        });
    }
    matches.sort_by(|a, b| a.date.cmp(&b.date).then(a.hour.cmp(&b.hour)));
    matches
}

fn drop_ghost_lines(
    matches: &mut [RawMatch],
    player_id: u32,
    club_ref: u32,
    national_ref: Option<u32>,
    joined_club: Option<&str>,
) {
    for m in matches.iter_mut() {
        if !m.played {
            continue;
        }
        let own = if m.home_ref == club_ref || m.away_ref == club_ref {
            Some(club_ref)
        } else if let Some(nr) = national_ref {
            if m.home_ref == nr || m.away_ref == nr {
                Some(nr)
            } else {
                None
            }
        } else {
            None
        };
        let Some(own_ref) = own else { continue };
        let home_is_mine = m.home_ref == own_ref;
        let (mine, other) = if home_is_mine {
            (&m.home_lineup, &mut m.away_lineup)
        } else {
            (&m.away_lineup, &mut m.home_lineup)
        };
        if !other.iter().any(|e| e.player_id == player_id) {
            continue;
        }
        let with_us = mine.iter().any(|e| e.player_id == player_id);
        let after_joining = own_ref == club_ref
            && joined_club
                .map(|j| m.date.as_str() >= j)
                .unwrap_or(false);
        if !with_us && !after_joining {
            continue;
        }
        for e in other.iter_mut() {
            if e.player_id == player_id {
                e.player_id = 0xFF00_0000 + ((m.key as u32) & 0x00FF_FFFF);
            }
        }
    }
}

fn derive_season(game_date: &str) -> String {
    let parts: Vec<u32> = game_date
        .split('-')
        .filter_map(|s| s.parse().ok())
        .collect();
    if parts.len() >= 2 {
        let (y, m) = (parts[0], parts[1]);
        if m >= 7 {
            format!("{}/{}", y, (y + 1) % 100)
        } else {
            format!("{}/{}", y.saturating_sub(1), y % 100)
        }
    } else {
        "Unknown".to_string()
    }
}

fn build_league_table(
    matches: &[RawMatch],
    teams: &HashMap<u32, Team>,
    comp_id: u16,
    player_club_ref: u32,
) -> Vec<TableRow> {
    let ms: Vec<&RawMatch> = matches.iter().filter(|m| m.comp_id == comp_id).collect();
    let mut counts: HashMap<u32, usize> = HashMap::new();
    for m in &ms {
        *counts.entry(m.home_ref).or_insert(0) += 1;
        *counts.entry(m.away_ref).or_insert(0) += 1;
    }
    let max_c = counts.values().copied().max().unwrap_or(0);
    let mut rows: HashMap<u32, TableRow> = HashMap::new();

    for m in ms {
        if counts.get(&m.home_ref).copied().unwrap_or(0) * 2 < max_c
            || counts.get(&m.away_ref).copied().unwrap_or(0) * 2 < max_c
        {
            continue;
        }
        for &r in &[m.home_ref, m.away_ref] {
            rows.entry(r).or_insert_with(|| TableRow {
                pos: 0,
                team: teams
                    .get(&r)
                    .map(|t| t.name.clone())
                    .unwrap_or_else(|| format!("Team #{}", r)),
                is_player_club: r == player_club_ref,
                p: 0,
                w: 0,
                d: 0,
                l: 0,
                gf: 0,
                ga: 0,
                gd: 0,
                pts: 0,
                form: Vec::new(),
            });
        }
        if !m.played {
            continue;
        }
        let pairs = [
            (m.home_ref, m.score[0] as u32, m.score[1] as u32),
            (m.away_ref, m.score[1] as u32, m.score[0] as u32),
        ];
        for (tref, gf, ga) in pairs {
            if let Some(row) = rows.get_mut(&tref) {
                row.p += 1;
                row.gf += gf;
                row.ga += ga;
                row.gd = row.gf as i32 - row.ga as i32;
                if gf > ga {
                    row.w += 1;
                    row.pts += 3;
                    row.form.push("W".to_string());
                } else if gf == ga {
                    row.d += 1;
                    row.pts += 1;
                    row.form.push("D".to_string());
                } else {
                    row.l += 1;
                    row.form.push("L".to_string());
                }
            }
        }
    }

    let mut list: Vec<TableRow> = rows.into_values().collect();
    list.sort_by(|a, b| {
        b.pts
            .cmp(&a.pts)
            .then(b.gd.cmp(&a.gd))
            .then(b.gf.cmp(&a.gf))
            .then(a.team.cmp(&b.team))
    });
    for (i, r) in list.iter_mut().enumerate() {
        r.pos = i + 1;
        if r.form.len() > 5 {
            r.form = r.form[r.form.len() - 5..].to_vec();
        }
    }
    list
}

fn read_last_match_goals(
    d: &[u8],
    layout: &Layout,
    matches: &[RawMatch],
    player_id: u32,
) -> Vec<GoalEvent> {
    let last = layout.player + LAST_MATCH_DELTA;
    if last + LAST_MATCH_SPAN > d.len() {
        return Vec::new();
    }
    let match_key = u32_le(d, last).unwrap_or(u32::MAX) as usize;
    let year = u16_le(d, last + 4).unwrap_or(0);
    if !(2000..=2100).contains(&year) {
        return Vec::new();
    }
    let Some(m) = matches.iter().find(|x| x.key == match_key && x.played) else {
        return Vec::new();
    };
    let on_sheet: HashSet<u32> = m
        .home_lineup
        .iter()
        .chain(m.away_lineup.iter())
        .map(|e| e.player_id)
        .collect();

    const PERIOD_START: [u32; 4] = [0, 45, 90, 105];
    let mut raw: Vec<(u32, u32, u32, Option<u32>, u32)> = Vec::new();
    let mut o = last + 8;
    while o + 40 <= last + LAST_MATCH_SPAN {
        let first = u32_le(d, o).unwrap_or(99);
        let minute = u32_le(d, o + 4).unwrap_or(999);
        let period = u32_le(d, o + 8).unwrap_or(99);
        let gtype = u32_le(d, o + 12).unwrap_or(99);
        let sid = u32_le(d, o + 20).unwrap_or(0);
        let aslot = u32_le(d, o + 24).unwrap_or(0);
        let aid = u32_le(d, o + 28).unwrap_or(0);
        let dist = f32_le(d, o + 32).unwrap_or(0.0);

        let no_assist = aslot == 0xFFFF && aid == 0;
        if first <= 1
            && minute <= 130
            && period <= 5
            && gtype <= 15
            && on_sheet.contains(&sid)
            && (no_assist || on_sheet.contains(&aid))
            && dist > 0.3
            && dist < 80.0
        {
            raw.push((
                minute,
                period,
                sid,
                if no_assist { None } else { Some(aid) },
                dist.round() as u32,
            ));
            o += 40;
        } else {
            o += 4;
        }
    }

    let add_period = raw.iter().any(|&(min, per, _, _, _)| {
        per > 0 && min < *PERIOD_START.get(per as usize).unwrap_or(&0)
    });
    let mut out: Vec<GoalEvent> = raw
        .into_iter()
        .map(|(min, per, sid, aid, dist)| {
            let final_min = if add_period {
                min + *PERIOD_START.get(per as usize).unwrap_or(&0)
            } else {
                min
            };
            GoalEvent {
                minute: final_min,
                scorer_id: sid,
                assist_id: aid,
                is_player_goal: sid == player_id,
                is_player_assist: aid == Some(player_id),
                distance_m: dist,
            }
        })
        .collect();
    out.sort_by_key(|g| g.minute);
    out
}

fn read_offers_and_interests(
    d: &[u8],
    teams: &HashMap<u32, Team>,
    player_id: u32,
    club_ref: u32,
    search_from: usize,
) -> (Vec<ContractOffer>, Vec<ClubInterest>) {
    let Some(m) = find_bytes(d, &OFFER_MARKER, search_from) else {
        return (Vec::new(), Vec::new());
    };

    let mut negotiating = HashSet::new();
    for k in 0..64usize {
        let o = m + 0x14 + NEGO_FROM_OFFERS + k * NEGO_SIZE;
        if o + NEGO_SIZE > d.len() {
            break;
        }
        if u16_le(d, o + 4) != Some(0xFFFF) && u32_le(d, o + 0x28) == Some(player_id) {
            if let Some(buyer) = u32_le(d, o + 8) {
                negotiating.insert(buyer);
            }
        }
    }

    let mut deadlines: HashMap<u16, Option<String>> = HashMap::new();
    for b in 0..20usize {
        let o = m + DEADLINES_OFF + b * 100;
        if o + 100 > d.len() || d[o] != 0 || d[o + 2] != 0xFF || d[o + 3] != 0xFF {
            break;
        }
        for k in 0..8usize {
            let r = o + 4 + k * 12;
            let id = u16_le(d, r).unwrap_or(0xFFFF);
            if id != 0xFFFF && d[r + 2] == 1 {
                deadlines.insert(id, read_date(d, r + 8));
            }
        }
    }

    let mut offers = Vec::new();
    for k in 0..40usize {
        let o = m + 0x10 + k * OFFER_STRIDE;
        if o + OFFER_STRIDE > d.len() {
            break;
        }
        let tref = u32_le(d, o + 4).unwrap_or(0xFFFFFFFF);
        if tref != 0xFFFFFFFF && !teams.contains_key(&tref) {
            break;
        }
        let id = u16_le(d, o).unwrap_or(0xFFFF);
        if id == 0xFFFF || tref == 0xFFFFFFFF || u32_le(d, o + 0x20) != Some(player_id) {
            continue;
        }
        let state = d[o + 8];
        let open = state == 1 && (tref == club_ref || (negotiating.contains(&tref) && deadlines.contains_key(&id)));
        let planned = state == 3 && tref != club_ref;
        offers.push(ContractOffer {
            club: teams.get(&tref).map(|t| t.name.clone()).unwrap_or_default(),
            status: if planned {
                "Accepted".to_string()
            } else if open {
                "Pending".to_string()
            } else {
                "Closed".to_string()
            },
            salary: u32_le(d, o + 0x24).unwrap_or(0) as i64 * 100,
            contract_until: read_date(d, o + 0x2C),
            deadline: deadlines.get(&id).cloned().flatten(),
        });
    }

    let mut interests = Vec::new();
    let base = m + 0x14 + INTERESTS_FROM_OFFERS;
    for k in 0..64usize {
        let o = base + k * INTEREST_SIZE;
        if o + INTEREST_SIZE > d.len() {
            break;
        }
        if u32_le(d, o + 4) != Some(player_id) {
            continue;
        }
        let tref = u32_le(d, o + 8).unwrap_or(0xFFFFFFFF);
        if let Some(club) = teams.get(&tref) {
            interests.push(ClubInterest {
                club: club.name.clone(),
                since: read_date(d, o + 0x20),
                valuation: u32_le(d, o + 0x24).unwrap_or(0) as i64 * 100,
                offer_made: d[o + 0x28] == 1,
            });
        }
    }

    (offers, interests)
}

fn read_poty(d: &[u8], layout: &Layout, teams: &HashMap<u32, Team>, player_id: u32) -> Vec<PotyYear> {
    let base = layout.player + POTY_DELTA;
    let mut out = Vec::new();
    for k in 0..6usize {
        let o = base + k * POTY_STRIDE;
        if o + 8 + 48 > d.len() || u32_le(d, o) != Some(k as u32) {
            break;
        }
        let year = u32_le(d, o + 4).unwrap_or(0);
        if !(1990..=2100).contains(&year) {
            continue;
        }
        let mut podium = Vec::new();
        for i in 0..3usize {
            let r = o + 8 + i * 16;
            let pid = u32_le(d, r + 4).unwrap_or(0);
            if pid == 0 || pid == 0xFFFFFFFF {
                break;
            }
            let tref = u32_le(d, r + 8).unwrap_or(0);
            podium.push(PotyEntry {
                player_id: pid,
                is_me: pid == player_id,
                club: teams
                    .get(&tref)
                    .map(|t| t.name.clone())
                    .unwrap_or_else(|| "Unknown".to_string()),
                points: u32_le(d, r + 12).unwrap_or(0),
            });
        }
        if !podium.is_empty() {
            out.push(PotyYear { year, podium });
        }
    }
    out.sort_by(|a, b| b.year.cmp(&a.year));
    out
}

pub fn parse_career(
    file_type: &str,
    game_version: &str,
    description: &[u8],
    d: &[u8],
) -> Result<ParsedCareer, String> {
    if file_type != "BL" {
        return Err(format!(
            "Expected a Become a Legend save ('BL'), got '{}'.",
            file_type
        ));
    }

    let desc = parse_description(description);
    let layout = detect_layout(d, desc.raw_player.as_deref())?;
    let p_off = layout.player;
    let pc_off = p_off + PLAYER_CLUB_DELTA;

    let player_id = u32_le(d, p_off).ok_or("Missing player ID")?;
    let player_name = pretty_name(&cstr(d, p_off + 8, 61));

    let teams = read_teams(d, &layout);
    let comps = read_competitions(d, &layout);
    let mut matches = read_matches(d, &teams, &comps, &layout);

    let club_ref = u32_le(d, pc_off).unwrap_or(0);
    let nat_ref = u32_le(d, pc_off + 4).unwrap_or(0xFFFFFFFF);
    let club = teams.get(&club_ref);
    let nat = teams.get(&nat_ref);

    let joined_club = read_date(d, pc_off + 0x3C);
    let first_club = u32_le(d, pc_off + 0x38)
        .filter(|&r| r != 0xFFFFFFFF)
        .and_then(|r| teams.get(&r).map(|t| t.name.clone()));
    let previous_club = u32_le(d, pc_off + 0x34)
        .filter(|&r| r != 0xFFFFFFFF)
        .and_then(|r| teams.get(&r).map(|t| t.name.clone()));

    let mut debuts = Vec::new();
    for step in 0..2usize {
        let o = pc_off + 0x70 + step * 0x30;
        if o + 24 > d.len() {
            break;
        }
        let kind = u32_le(d, o).unwrap_or(99);
        let y = u32_le(d, o + 4).unwrap_or(0);
        let m = u32_le(d, o + 8).unwrap_or(0);
        if (kind == 0 || kind == 2) && (2000..=2100).contains(&y) && (1..=12).contains(&m) {
            debuts.push(DebutRecord {
                kind: if kind == 0 { "Club" } else { "National Team" }.to_string(),
                date: format!("{:04}-{:02}", y, m),
                competition: u32_le(d, o + 12).and_then(|c| comps.get(&(c as u16)).cloned()),
                team: u32_le(d, o + 16).and_then(|r| teams.get(&r).map(|t| t.name.clone())),
                opponent: u32_le(d, o + 20).and_then(|r| teams.get(&r).map(|t| t.name.clone())),
            });
        }
    }

    drop_ghost_lines(
        &mut matches,
        player_id,
        club_ref,
        nat.map(|t| t.team_ref),
        joined_club.as_deref(),
    );

    // Resolve game date (disambiguate DD/MM vs MM/DD using latest played match)
    let latest_played = matches
        .iter()
        .filter(|m| m.played)
        .map(|m| m.date.as_str())
        .max()
        .unwrap_or("");
    let game_date = if desc.date_options.len() > 1 {
        let anchor_str = if !latest_played.is_empty() {
            latest_played
        } else {
            matches
                .first()
                .map(|m| m.date.as_str())
                .unwrap_or(&desc.date_options[0])
        };
        let anchor = NaiveDate::parse_from_str(anchor_str, "%Y-%m-%d").ok();
        let after: Vec<&String> = desc
            .date_options
            .iter()
            .filter(|d| d.as_str() >= latest_played)
            .collect();
        let pool: Vec<&String> = if after.is_empty() {
            desc.date_options.iter().collect()
        } else {
            after
        };
        pool.into_iter()
            .min_by_key(|d| {
                let parsed = NaiveDate::parse_from_str(d, "%Y-%m-%d").ok();
                match (parsed, anchor) {
                    (Some(a), Some(b)) => (a - b).num_days().abs(),
                    _ => i64::MAX,
                }
            })
            .cloned()
            .unwrap_or_else(|| desc.date_options[0].clone())
    } else {
        desc.date_options
            .first()
            .cloned()
            .unwrap_or_else(|| latest_played.to_string())
    };
    let season_label = derive_season(&game_date);

    // Identify player's primary domestic league (competition with most club fixtures)
    let mut comp_counts: HashMap<u16, usize> = HashMap::new();
    for m in &matches {
        if m.home_ref == club_ref || m.away_ref == club_ref {
            *comp_counts.entry(m.comp_id).or_insert(0) += 1;
        }
    }
    let league_comp_id = comp_counts
        .into_iter()
        .max_by_key(|&(_, count)| count)
        .map(|(id, _)| id);

    let league_table = league_comp_id
        .map(|cid| build_league_table(&matches, &teams, cid, club_ref))
        .unwrap_or_default();

    let league_name = league_comp_id
        .and_then(|cid| comps.get(&cid).cloned())
        .or(desc.league);

    // Extract all played matches where our player appeared
    let mut player_matches = Vec::new();
    for m in &matches {
        if !m.played {
            continue;
        }
        let (is_home, entry) = if let Some(e) = m.home_lineup.iter().find(|e| e.player_id == player_id) {
            (true, e)
        } else if let Some(e) = m.away_lineup.iter().find(|e| e.player_id == player_id) {
            (false, e)
        } else {
            continue;
        };

        let home_name = teams
            .get(&m.home_ref)
            .map(|t| t.name.clone())
            .unwrap_or_else(|| format!("Team #{}", m.home_ref));
        let away_name = teams
            .get(&m.away_ref)
            .map(|t| t.name.clone())
            .unwrap_or_else(|| format!("Team #{}", m.away_ref));

        let (my_goals, opp_goals) = if is_home {
            (m.score[0], m.score[1])
        } else {
            (m.score[1], m.score[0])
        };
        let result = if my_goals > opp_goals {
            "W"
        } else if my_goals == opp_goals {
            "D"
        } else {
            "L"
        }
        .to_string();

        player_matches.push(PlayerMatch {
            season: season_label.clone(),
            date: m.date.clone(),
            competition: m.comp_name.clone(),
            round: m.round,
            home_team: home_name.clone(),
            away_team: away_name.clone(),
            home_goals: m.score[0],
            away_goals: m.score[1],
            aet: m.aet,
            pens: m.pens,
            player_team: if is_home { home_name.clone() } else { away_name.clone() },
            opponent: if is_home { away_name } else { home_name },
            is_home,
            result,
            starter: entry.starter,
            minutes: entry.minutes,
            rating: entry.rating_raw as f64 / 10.0,
            goals: entry.goals,
            assists: entry.assists,
            card: entry.card.clone(),
            pos_played: match_pos_label(entry.pos).to_string(),
        });
    }

    // Next 10 upcoming matches for player's club or national team
    let upcoming_matches: Vec<UpcomingMatch> = matches
        .iter()
        .filter(|m| {
            !m.played
                && m.date.as_str() >= game_date.as_str()
                && (m.home_ref == club_ref
                    || m.away_ref == club_ref
                    || nat.map(|n| m.home_ref == n.team_ref || m.away_ref == n.team_ref).unwrap_or(false))
        })
        .take(10)
        .map(|m| UpcomingMatch {
            date: m.date.clone(),
            competition: m.comp_name.clone(),
            home_team: teams.get(&m.home_ref).map(|t| t.name.clone()).unwrap_or_default(),
            away_team: teams.get(&m.away_ref).map(|t| t.name.clone()).unwrap_or_default(),
            is_home: m.home_ref == club_ref || nat.map(|n| m.home_ref == n.team_ref).unwrap_or(false),
        })
        .collect();

    let salary_raw = u32_le(d, pc_off + 0x30).unwrap_or(0);
    let salary = if salary_raw > 0 && salary_raw < 10_000_000 {
        Some(salary_raw as i64 * 100)
    } else {
        None
    };

    let career_start = layout.career_start.and_then(|cs| {
        if u32_le(d, cs + 0x1C) == Some(player_id) {
            read_date(d, cs + 4)
        } else {
            None
        }
    });

    let last_match_goals = read_last_match_goals(d, &layout, &matches, player_id);
    let (offers, interests) =
        read_offers_and_interests(d, &teams, player_id, club_ref, OFFER_SEARCH_FROM.min(p_off));
    let poty = read_poty(d, &layout, &teams, player_id);

    Ok(ParsedCareer {
        game_version: game_version.to_string(),
        game_date,
        season_label,
        layout_standard: layout.standard,
        player: PlayerInfo {
            id: player_id,
            name: player_name,
            nationality: nat.map(|t| t.name.clone()),
            contract_until: read_date(d, pc_off + 0x0C),
            salary,
            career_start,
            first_club,
            previous_club,
            joined_club,
            debuts,
            profile: read_player_profile(d, p_off),
        },
        club_name: club.map(|t| t.name.clone()).unwrap_or_else(|| "Unknown Club".to_string()),
        club_coach: club.and_then(|t| t.coach.clone()),
        club_stadium: club.and_then(|t| t.stadium.clone()),
        national_team: nat.map(|t| t.name.clone()),
        league_name,
        player_matches,
        upcoming_matches,
        league_table,
        last_match_goals,
        offers,
        interests,
        poty,
    })
}
