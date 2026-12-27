use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_hades_local_schema",
        sql: r#"
            CREATE TABLE IF NOT EXISTS fiscal_years (
                id TEXT PRIMARY KEY,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('ouvert', 'clos'))
            );

            CREATE TABLE IF NOT EXISTS journal_entries (
                id TEXT PRIMARY KEY,
                fiscal_year_id TEXT NOT NULL,
                idempotency_key TEXT NOT NULL UNIQUE,
                entry_date TEXT NOT NULL,
                journal_code TEXT NOT NULL,
                reference TEXT NOT NULL,
                label TEXT NOT NULL,
                reversal_of_id TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (fiscal_year_id) REFERENCES fiscal_years(id)
            );

            CREATE TABLE IF NOT EXISTS journal_lines (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                entry_id TEXT NOT NULL,
                account_code TEXT NOT NULL,
                label TEXT,
                debit INTEGER NOT NULL CHECK (debit >= 0),
                credit INTEGER NOT NULL CHECK (credit >= 0),
                FOREIGN KEY (entry_id) REFERENCES journal_entries(id)
            );

            CREATE TABLE IF NOT EXISTS sync_queue (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                idempotency_key TEXT NOT NULL UNIQUE,
                operation_type TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'conflict')),
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
        "#,
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:hades.db", migrations)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
