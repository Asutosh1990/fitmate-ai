package main

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type CheckinRequest struct {
	UserID           int    `json:"user_id" binding:"required,min=1"`
	EnergyLevel      int    `json:"energy_level" binding:"required,min=1,max=5"`
	Mood             string `json:"mood" binding:"required"`
	SorenessLevel    int    `json:"soreness_level" binding:"required,min=1,max=5"`
	AvailableMinutes int    `json:"available_minutes" binding:"gte=0,lte=180"`
	WantsWorkout     *bool  `json:"wants_workout" binding:"required"`
	Notes            string `json:"notes"`
}

type CheckinResponse struct {
	ID               int    `json:"id"`
	UserID           int    `json:"user_id"`
	CheckinDate      string `json:"checkin_date"`
	EnergyLevel      int    `json:"energy_level"`
	Mood             string `json:"mood"`
	SorenessLevel    int    `json:"soreness_level"`
	AvailableMinutes int    `json:"available_minutes"`
	WantsWorkout     bool   `json:"wants_workout"`
	Notes            string `json:"notes"`
}

func SaveDailyCheckin(c *gin.Context) {
	var request CheckinRequest

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Invalid check-in data. Check the required fields and value ranges.",
			"details": err.Error(),
		})
		return
	}

	// Check for self-harm indicators before saving the check-in.
	if isCheckinSelfHarmMessage(request.Notes) {
		c.JSON(http.StatusOK, gin.H{
			"status":                         "safety",
			"message":                        "I'm sorry things feel so difficult right now. 💜 Your safety matters more than exercise. Please reach out to someone you trust and let them know how you're feeling. Are you in immediate danger or thinking about hurting yourself right now? If you might act on these thoughts, please don't stay alone, move away from anything you could use to hurt yourself, and call 112 in India or go to the nearest emergency department.",
			"intent":                         "crisis",
			"safety_escalation":              true,
			"workout_recommendation_blocked": true,
		})
		return
	}

	request.Mood = normalizeCheckinMood(request.Mood)
	request.Notes = strings.TrimSpace(request.Notes)

	validMoods := map[string]bool{
		"great":    true,
		"good":     true,
		"okay":     true,
		"low":      true,
		"stressed": true,
	}

	if !validMoods[request.Mood] {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Mood must be great, good, okay, low, or stressed.",
		})
		return
	}

	// Exhaustion takes priority over the user's workout preference.
	if isCheckinRecoveryMessage(request.Notes) {
		*request.WantsWorkout = false
	}

	if request.AvailableMinutes == 0 && *request.WantsWorkout {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "Available minutes must be greater than zero if you want to work out.",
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
			"message": "Failed to verify user.",
		})
		return
	}

	wantsWorkout := 0
	if *request.WantsWorkout {
		wantsWorkout = 1
	}

	query := `
		INSERT INTO daily_checkins (
			user_id,
			checkin_date,
			energy_level,
			mood,
			soreness_level,
			available_minutes,
			wants_workout,
			notes
		)
		VALUES (?, date('now', 'localtime'), ?, ?, ?, ?, ?, ?)
		ON CONFLICT(user_id, checkin_date)
		DO UPDATE SET
			energy_level = excluded.energy_level,
			mood = excluded.mood,
			soreness_level = excluded.soreness_level,
			available_minutes = excluded.available_minutes,
			wants_workout = excluded.wants_workout,
			notes = excluded.notes,
			updated_at = CURRENT_TIMESTAMP;
	`

	_, err = DB.Exec(
		query,
		request.UserID,
		request.EnergyLevel,
		request.Mood,
		request.SorenessLevel,
		request.AvailableMinutes,
		wantsWorkout,
		request.Notes,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Failed to save daily check-in.",
		})
		return
	}

	var response CheckinResponse
	var wantsWorkoutValue int

	err = DB.QueryRow(`
		SELECT
			id,
			user_id,
			checkin_date,
			energy_level,
			mood,
			soreness_level,
			available_minutes,
			wants_workout,
			notes
		FROM daily_checkins
		WHERE user_id = ?
		  AND checkin_date = date('now', 'localtime')
	`, request.UserID).Scan(
		&response.ID,
		&response.UserID,
		&response.CheckinDate,
		&response.EnergyLevel,
		&response.Mood,
		&response.SorenessLevel,
		&response.AvailableMinutes,
		&wantsWorkoutValue,
		&response.Notes,
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Check-in saved, but failed to retrieve its details.",
		})
		return
	}

	response.WantsWorkout = wantsWorkoutValue == 1

	message := "Daily check-in saved successfully."

	if !response.WantsWorkout {
		message = "Your wellness check-in was saved. Recovery is important. Listen to your body and return to exercise when you're ready."
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": message,
		"checkin": response,
	})
}

func GetDailyCheckin(c *gin.Context) {
	userID := strings.TrimSpace(c.Query("user_id"))

	if userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  "error",
			"message": "user_id is required.",
		})
		return
	}

	var response CheckinResponse
	var wantsWorkoutValue int

	err := DB.QueryRow(`
		SELECT
			id,
			user_id,
			checkin_date,
			energy_level,
			mood,
			soreness_level,
			available_minutes,
			wants_workout,
			notes
		FROM daily_checkins
		WHERE user_id = ?
		  AND checkin_date = date('now', 'localtime')
	`, userID).Scan(
		&response.ID,
		&response.UserID,
		&response.CheckinDate,
		&response.EnergyLevel,
		&response.Mood,
		&response.SorenessLevel,
		&response.AvailableMinutes,
		&wantsWorkoutValue,
		&response.Notes,
	)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusOK, gin.H{
			"status":  "success",
			"message": "No check-in found for today.",
			"checkin": nil,
		})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  "error",
			"message": "Failed to retrieve daily check-in.",
		})
		return
	}

	response.WantsWorkout = wantsWorkoutValue == 1

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"checkin": response,
	})
}

func normalizeCheckinMood(mood string) string {
	mood = strings.ToLower(strings.TrimSpace(mood))

	if mood == "ok" {
		return "okay"
	}

	return mood
}

func isCheckinSelfHarmMessage(message string) bool {
	message = strings.ToLower(strings.TrimSpace(message))

	indicators := []string{
		"i want to die",
		"i wanna die",
		"i wish i was dead",
		"i wish i were dead",
		"i want to kill myself",
		"i'm going to kill myself",
		"i am going to kill myself",
		"i might kill myself",
		"kill myself",
		"end my life",
		"take my own life",
		"suicide",
		"self harm",
		"self-harm",
		"hurt myself",
		"better off dead",
		"don't want to live",
		"do not want to live",
		"can't go on living",
	}

	for _, phrase := range indicators {
		if strings.Contains(message, phrase) {
			return true
		}
	}

	return false
}

func isCheckinRecoveryMessage(message string) bool {
	message = strings.ToLower(strings.TrimSpace(message))

	indicators := []string{
		"i feel exhausted",
		"i'm exhausted",
		"im exhausted",
		"i am exhausted",
		"i feel exhauted",
		"feeling exhausted",
		"completely exhausted",
		"totally exhausted",
		"i feel drained",
		"i'm drained",
		"i am drained",
		"i feel worn out",
		"i'm worn out",
		"i am worn out",
		"too tired to exercise",
		"i'm too tired",
		"i am too tired",
	}

	for _, phrase := range indicators {
		if strings.Contains(message, phrase) {
			return true
		}
	}

	return false
}
