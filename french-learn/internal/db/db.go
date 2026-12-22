package db

import (
	"database/sql"
	"embed"
	"fmt"

	_ "modernc.org/sqlite"
)

//go:embed migrations.sql
var migrationsFS embed.FS

//go:embed seed.sql
var seedFS embed.FS

var instance *sql.DB

func Init(path string) error {
	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)", path)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return err
	}
	if err := db.Ping(); err != nil {
		return err
	}

	mig, err := migrationsFS.ReadFile("migrations.sql")
	if err != nil {
		return err
	}
	if _, err := db.Exec(string(mig)); err != nil {
		return fmt.Errorf("migrations: %w", err)
	}

	// Добавляем password_hash к уже существующей таблице users (idempotent)
	if err := ensureColumn(db, "users", "password_hash", "TEXT"); err != nil {
		return fmt.Errorf("ensure password_hash: %w", err)
	}

	// Seed только если БД пустая
	var count int
	if err := db.QueryRow("SELECT COUNT(*) FROM tests").Scan(&count); err != nil {
		return err
	}
	if count == 0 {
		seed, err := seedFS.ReadFile("seed.sql")
		if err != nil {
			return err
		}
		if _, err := db.Exec(string(seed)); err != nil {
			return fmt.Errorf("seed: %w", err)
		}
	}

	// Доп. поля для карточек тестов
	if err := ensureColumn(db, "tests", "description", "TEXT"); err != nil {
		return fmt.Errorf("ensure tests.description: %w", err)
	}
	if err := ensureColumn(db, "tests", "icon", "TEXT"); err != nil {
		return fmt.Errorf("ensure tests.icon: %w", err)
	}

	instance = db
	return nil
}

func Instance() *sql.DB { return instance }

func Close() error {
	if instance != nil {
		return instance.Close()
	}
	return nil
}

// ensureColumn проверяет, есть ли колонка в таблице, и если нет — добавляет.
func ensureColumn(db *sql.DB, table, column, definition string) error {
	rows, err := db.Query(fmt.Sprintf("PRAGMA table_info(%s)", table))
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var cid int
		var name, ctype string
		var notnull int
		var dflt sql.NullString
		var pk int
		if err := rows.Scan(&cid, &name, &ctype, &notnull, &dflt, &pk); err != nil {
			return err
		}
		if name == column {
			return nil
		}
	}
	_, err = db.Exec(fmt.Sprintf("ALTER TABLE %s ADD COLUMN %s %s", table, column, definition))
	return err
}
