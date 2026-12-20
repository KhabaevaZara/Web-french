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
