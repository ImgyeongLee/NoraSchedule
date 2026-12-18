//! Culture log: exhibitions, films, music, games and anything else the user saw, took part in,
//! owns or plans to see, with a rating, a review or work notes, a poster and free-form fields
//! ("Director", "Venue", "Platform", …). Books keep their own log in `reading.rs`.

use chrono::NaiveDate;
use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use crate::db::{D_FMT, Db, DbResult, now_ts, parse_d};

/// One custom field: a label the user chose and its value.
#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct CultureField {
    pub label: String,
    #[serde(default)]
    pub value: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct CultureItem {
    pub id: i64,
    pub title: String,
    /// `exhibition`, `movie`, `music`, `game` or `other` (see `KINDS`).
    pub kind: String,
    /// Built in: `watched`, `made` (took part / worked on it), `owned`, `planned`. Users can rename
    /// those and add their own (ids like `a-lq3x9`); names and order live in the settings.
    pub activity: String,
    /// When it was seen or done; for `planned`, when it is planned for.
    #[serde(default)]
    pub date: Option<NaiveDate>,
    /// Half stars: 0 (not rated) to 10 (five stars).
    #[serde(default)]
    pub rating: u8,
    /// Review or work notes, Markdown.
    #[serde(default)]
    pub review: String,
    /// Poster or key image file name, see `images.rs`.
    #[serde(default)]
    pub image: Option<String>,
    #[serde(default)]
    pub fields: Vec<CultureField>,
    #[serde(default)]
    pub created_at: i64,
}

impl CultureItem {
    pub const KINDS: [&'static str; 5] = ["exhibition", "movie", "music", "game", "other"];
    pub const MAX_RATING: u8 = 10;
    pub const MAX_FIELDS: usize = 30;

    /// Trims the text, drops empty custom fields and keeps the rating in range.
    pub fn cleaned(self) -> Self {
        let fields = self
            .fields
            .into_iter()
            .map(|f| CultureField { label: f.label.trim().into(), value: f.value.trim().into() })
            .filter(|f| !f.label.is_empty() || !f.value.is_empty())
            .take(Self::MAX_FIELDS)
            .collect();
        CultureItem {
            title: self.title.trim().into(),
            rating: self.rating.min(Self::MAX_RATING),
            image: self.image.filter(|name| crate::images::is_safe_name(name)),
            fields,
            ..self
        }
    }

    pub fn is_valid(&self) -> bool {
        !self.title.is_empty() && Self::KINDS.contains(&self.kind.as_str()) && is_activity_id(&self.activity)
    }
}

/// Activity ids are short and plain (`watched`, `a-lq3x9`); the names users see are kept elsewhere.
pub fn is_activity_id(id: &str) -> bool {
    (1..=40).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

const COLUMNS: &str = "id, title, kind, activity, date, rating, review, image, fields, created_at";

fn item_from_row(r: &Row) -> DbResult<CultureItem> {
    let date: Option<String> = r.get(4)?;
    let fields: String = r.get(8)?;
    Ok(CultureItem {
        id: r.get(0)?,
        title: r.get(1)?,
        kind: r.get(2)?,
        activity: r.get(3)?,
        date: date.map(parse_d),
        rating: r.get(5)?,
        review: r.get(6)?,
        image: r.get(7)?,
        fields: serde_json::from_str(&fields).unwrap_or_default(),
        created_at: r.get(9)?,
    })
}

impl Db {
    /// Every entry, latest date first; undated ones after, most recently added first.
    pub fn culture_items(&self) -> DbResult<Vec<CultureItem>> {
        let mut st = self.conn.prepare(&format!(
            "SELECT {COLUMNS} FROM culture_items ORDER BY date IS NULL, date DESC, created_at DESC, id DESC"
        ))?;
        st.query_map([], item_from_row)?.collect()
    }

    pub fn save_culture_item(&self, c: &CultureItem) -> DbResult<i64> {
        let date = c.date.map(|d| d.format(D_FMT).to_string());
        let fields = serde_json::to_string(&c.fields).unwrap_or_else(|_| "[]".into());
        if c.id == 0 {
            let created = if c.created_at > 0 { c.created_at } else { now_ts() };
            self.conn.execute(
                "INSERT INTO culture_items(title, kind, activity, date, rating, review, image, fields, created_at)
                 VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![c.title, c.kind, c.activity, date, c.rating, c.review, c.image, fields, created],
            )?;
            Ok(self.conn.last_insert_rowid())
        } else {
            self.conn.execute(
                "UPDATE culture_items SET title=?1, kind=?2, activity=?3, date=?4, rating=?5, review=?6, image=?7, fields=?8
                 WHERE id=?9",
                params![c.title, c.kind, c.activity, date, c.rating, c.review, c.image, fields, c.id],
            )?;
            Ok(c.id)
        }
    }

    /// Moves every entry of one activity to another (when an activity is deleted); returns how many.
    pub fn move_culture_activity(&self, from: &str, to: &str) -> DbResult<usize> {
        self.conn.execute("UPDATE culture_items SET activity=?2 WHERE activity=?1", params![from, to])
    }

    /// Deletes an entry and returns it, so the deletion can be undone.
    pub fn delete_culture_item(&self, id: i64) -> DbResult<Option<CultureItem>> {
        let stored = self
            .conn
            .query_row(&format!("SELECT {COLUMNS} FROM culture_items WHERE id=?1"), [id], item_from_row)
            .optional()?;
        self.conn.execute("DELETE FROM culture_items WHERE id=?1", [id])?;
        Ok(stored)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::tests::{d, temp_db};

    fn item(title: &str, kind: &str, activity: &str, date: Option<&str>) -> CultureItem {
        CultureItem {
            id: 0,
            title: title.into(),
            kind: kind.into(),
            activity: activity.into(),
            date: date.map(d),
            rating: 0,
            review: String::new(),
            image: None,
            fields: vec![],
            created_at: 0,
        }
    }

    #[test]
    fn entries_round_trip_with_their_fields_newest_first() {
        let (db, path) = temp_db();
        let mut film = item("Past Lives", "movie", "watched", Some("2026-03-02"));
        film.rating = 9;
        film.fields = vec![CultureField { label: "Director".into(), value: "Celine Song".into() }];
        let film_id = db.save_culture_item(&film).unwrap();
        db.save_culture_item(&item("Monet", "exhibition", "planned", Some("2026-12-20"))).unwrap();
        db.save_culture_item(&item("Vinyl", "music", "owned", None)).unwrap();

        let all = db.culture_items().unwrap();
        assert_eq!(all.iter().map(|c| c.title.as_str()).collect::<Vec<_>>(), ["Monet", "Past Lives", "Vinyl"]);
        let stored = all.iter().find(|c| c.id == film_id).unwrap();
        assert_eq!(stored.fields, film.fields);
        assert_eq!(stored.rating, 9);

        let mut moved = stored.clone();
        moved.activity = "made".into();
        moved.fields.clear();
        db.save_culture_item(&moved).unwrap();
        let again = db.culture_items().unwrap().into_iter().find(|c| c.id == film_id).unwrap();
        assert_eq!((again.activity.as_str(), again.fields.len()), ("made", 0));

        db.save_culture_item(&item("Encore", "movie", "a-rewatch", Some("2026-03-09"))).unwrap();
        assert_eq!(db.move_culture_activity("a-rewatch", "watched").unwrap(), 1);
        assert!(db.culture_items().unwrap().iter().all(|c| c.activity != "a-rewatch"));

        let removed = db.delete_culture_item(film_id).unwrap().unwrap();
        assert_eq!(removed.title, "Past Lives");
        assert_eq!(db.culture_items().unwrap().len(), 3);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn cleaning_drops_empty_fields_and_checks_the_kind() {
        let mut c = item("  Elden Ring ", "game", "watched", None);
        c.rating = 40;
        c.fields = vec![
            CultureField { label: " Platform ".into(), value: " PS5 ".into() },
            CultureField { label: " ".into(), value: "".into() },
        ];
        let c = c.cleaned();
        assert_eq!(c.title, "Elden Ring");
        assert_eq!(c.rating, CultureItem::MAX_RATING);
        assert_eq!(c.fields, vec![CultureField { label: "Platform".into(), value: "PS5".into() }]);
        assert!(c.is_valid());
        assert!(!item("x", "book", "watched", None).is_valid());
        assert!(item("x", "movie", "a-lq3x9", None).is_valid());
        assert!(!item("x", "movie", "Not An Id", None).is_valid());
        assert!(!item("x", "movie", "", None).is_valid());
        assert!(!item(" ", "movie", "watched", None).cleaned().is_valid());
    }
}
