package main

import (
	"database/sql"
	"log"

	_ "modernc.org/sqlite"
)

var DB *sql.DB

func ConnectDatabase() {
	var err error

	DB, err = sql.Open("sqlite", "./fitmate.db")
	if err != nil {
		log.Fatal("Failed to open database:", err)
	}

	if err = DB.Ping(); err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	log.Println("SQLite database connected successfully")

	createUsersTable()
	createUserProfilesTable()
	createCheckinsTable()
	createWorkoutHistoryTable()
}

func createUsersTable() {
	query := `
	CREATE TABLE IF NOT EXISTS users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		email TEXT UNIQUE NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);`

	if _, err := DB.Exec(query); err != nil {
		log.Fatal("Failed to create users table:", err)
	}

	log.Println("Users table ready")
}

func createUserProfilesTable() {
	query := `
	CREATE TABLE IF NOT EXISTS user_profiles (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL UNIQUE,
		fitness_goal TEXT NOT NULL,
		experience_level TEXT NOT NULL,
		workout_location TEXT NOT NULL,
		available_days INTEGER NOT NULL,
		workout_duration INTEGER NOT NULL,
		equipment TEXT,
		exercise_limitations TEXT,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (user_id) REFERENCES users(id)
	);`

	if _, err := DB.Exec(query); err != nil {
		log.Fatal("Failed to create user_profiles table:", err)
	}

	log.Println("User profiles table ready")
}

func createCheckinsTable() {
	query := `
	CREATE TABLE IF NOT EXISTS daily_checkins (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		checkin_date TEXT NOT NULL,
		energy_level INTEGER NOT NULL,
		mood TEXT NOT NULL,
		soreness_level INTEGER NOT NULL,
		available_minutes INTEGER NOT NULL,
		wants_workout INTEGER NOT NULL,
		notes TEXT,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(user_id, checkin_date),
		FOREIGN KEY (user_id) REFERENCES users(id)
	);`

	if _, err := DB.Exec(query); err != nil {
		log.Fatal("Failed to create daily_checkins table:", err)
	}

	log.Println("Daily check-ins table ready")
}

func createWorkoutHistoryTable() {
	query := `
	CREATE TABLE IF NOT EXISTS workout_history (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		workout_date TEXT NOT NULL,
		day TEXT NOT NULL,
		purpose TEXT,
		total_minutes INTEGER NOT NULL DEFAULT 0,
		total_exercises INTEGER NOT NULL DEFAULT 0,
		completed_count INTEGER NOT NULL DEFAULT 0,
		completed_exercises TEXT NOT NULL DEFAULT '[]',
		completion_status TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (user_id) REFERENCES users(id)
	);
	`

	_, err := DB.Exec(query)
	if err != nil {
		log.Fatal("Failed to create workout history table:", err)
	}

	log.Println("Workout history table ready")
}
