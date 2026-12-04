package main

import (
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

type UserProfile struct {
	UserID             int    `json:"user_id"`
	FitnessGoal        string `json:"fitness_goal"`
	ExperienceLevel    string `json:"experience_level"`
	WorkoutLocation    string `json:"workout_location"`
	AvailableDays      int    `json:"available_days"`
	WorkoutDuration    int    `json:"workout_duration"`
	Equipment          string `json:"equipment"`
	ExerciseLimitations string `json:"exercise_limitations"`
}

func SaveOnboarding(c *gin.Context) {
	var profile UserProfile

	if err := c.ShouldBindJSON(&profile); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request",
		})
		return
	}

	if profile.UserID <= 0 ||
		profile.FitnessGoal == "" ||
		profile.ExperienceLevel == "" ||
		profile.WorkoutLocation == "" ||
		profile.AvailableDays < 1 ||
		profile.AvailableDays > 7 ||
		profile.WorkoutDuration <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Please provide valid onboarding details",
		})
		return
	}

	result, err := DB.Exec(`
		INSERT INTO user_profiles (
			user_id, fitness_goal, experience_level,
			workout_location, available_days, workout_duration,
			equipment, exercise_limitations
		)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(user_id) DO UPDATE SET
			fitness_goal = excluded.fitness_goal,
			experience_level = excluded.experience_level,
			workout_location = excluded.workout_location,
			available_days = excluded.available_days,
			workout_duration = excluded.workout_duration,
			equipment = excluded.equipment,
			exercise_limitations = excluded.exercise_limitations
	`,
		profile.UserID,
		profile.FitnessGoal,
		profile.ExperienceLevel,
		profile.WorkoutLocation,
		profile.AvailableDays,
		profile.WorkoutDuration,
		profile.Equipment,
		profile.ExerciseLimitations,
	)

	if err != nil {
    log.Println("Onboarding database error:", err)

    c.JSON(http.StatusInternalServerError, gin.H{
        "error": "Failed to save fitness profile",
        "details": err.Error(),
    })
    return
}

	_ = result

	c.JSON(http.StatusOK, gin.H{
		"message": "Fitness profile saved successfully",
		"profile": profile,
	})
}
