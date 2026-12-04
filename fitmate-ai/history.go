package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

type WorkoutHistoryRequest struct {
	UserID             int      `json:"user_id" binding:"required"`
	Day                string   `json:"day" binding:"required"`
	Purpose            string   `json:"purpose"`
	TotalMinutes       int      `json:"total_minutes" binding:"gte=0"`
	TotalExercises     int      `json:"total_exercises" binding:"gte=0"`
	CompletedCount     int      `json:"completed_count" binding:"gte=0"`
	CompletedExercises []string `json:"completed_exercises"`
	CompletionStatus   string   `json:"completion_status" binding:"required"`
}

type WorkoutHistoryItem struct {
	ID                 int      `json:"id"`
	UserID             int      `json:"user_id"`
	WorkoutDate        string   `json:"workout_date"`
	Day                string   `json:"day"`
	Purpose            string   `json:"purpose"`
	TotalMinutes       int      `json:"total_minutes"`
	TotalExercises     int      `json:"total_exercises"`
	CompletedCount     int      `json:"completed_count"`
	CompletedExercises []string `json:"completed_exercises"`
	CompletionStatus   string   `json:"completion_status"`
}

func SaveWorkoutHistory(c *gin.Context) {
	var request WorkoutHistoryRequest

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Invalid workout history details.",
		})
		return
	}

	if request.CompletedCount > request.TotalExercises {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Completed exercise count cannot exceed total exercises.",
		})
		return
	}

	if request.CompletionStatus != "completed" &&
		request.CompletionStatus != "partial" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Invalid completion status.",
		})
		return
	}

	var userID int
	err := DB.QueryRow(
		"SELECT id FROM users WHERE id = ?",
		request.UserID,
	).Scan(&userID)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  "error",
			"message": "User not found.",
		})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Unable to verify user.",
		})
		return
	}

	exercisesJSON, err := json.Marshal(request.CompletedExercises)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Unable to process completed exercises.",
		})
		return
	}

	workoutDate := time.Now().Format("2006-01-02")

	result, err := DB.Exec(`
		INSERT INTO workout_history (
			user_id,
			workout_date,
			day,
			purpose,
			total_minutes,
			total_exercises,
			completed_count,
			completed_exercises,
			completion_status
		)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		request.UserID,
		workoutDate,
		request.Day,
		request.Purpose,
		request.TotalMinutes,
		request.TotalExercises,
		request.CompletedCount,
		string(exercisesJSON),
		request.CompletionStatus,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Unable to save workout history.",
		})
		return
	}

	id, err := result.LastInsertId()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Workout saved, but its ID could not be retrieved.",
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"status":  "success",
		"message": "Workout history saved successfully.",
		"id":      id,
	})
}

func GetWorkoutHistory(c *gin.Context) {
	userID := c.Query("user_id")

	if userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "User ID is required.",
		})
		return
	}

	rows, err := DB.Query(`
		SELECT
			id,
			user_id,
			workout_date,
			day,
			purpose,
			total_minutes,
			total_exercises,
			completed_count,
			completed_exercises,
			completion_status
		FROM workout_history
		WHERE user_id = ?
		ORDER BY workout_date DESC, id DESC
	`, userID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Unable to retrieve workout history.",
		})
		return
	}
	defer rows.Close()

	history := []WorkoutHistoryItem{}

	for rows.Next() {
		var item WorkoutHistoryItem
		var exercisesJSON string

		err := rows.Scan(
			&item.ID,
			&item.UserID,
			&item.WorkoutDate,
			&item.Day,
			&item.Purpose,
			&item.TotalMinutes,
			&item.TotalExercises,
			&item.CompletedCount,
			&exercisesJSON,
			&item.CompletionStatus,
		)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"status":  "error",
				"message": "Unable to read workout history.",
			})
			return
		}

		if err := json.Unmarshal([]byte(exercisesJSON), &item.CompletedExercises); err != nil {
			item.CompletedExercises = []string{}
		}

		history = append(history, item)
	}

	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Unable to read workout history.",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"history": history,
	})
}
