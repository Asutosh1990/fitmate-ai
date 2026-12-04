package main

import (
	"database/sql"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type AdaptiveCheckin struct {
	ID               int    `json:"id"`
	UserID           int    `json:"user_id"`
	CheckinDate      string `json:"checkin_date"`
	EnergyLevel      int    `json:"energy_level"`
	Mood             string `json:"mood"`
	SorenessLevel    int    `json:"soreness_level"`
	AvailableMinutes int    `json:"available_minutes"`
	WantsWorkout     bool   `json:"wants_workout"`
}

type AdaptiveWorkoutResponse struct {
	UserID            int             `json:"user_id"`
	Status            string          `json:"status"`
	Message           string          `json:"message"`
	WorkoutDay        string          `json:"workout_day,omitempty"`
	AdaptationReasons []string        `json:"adaptation_reasons"`
	Checkin           AdaptiveCheckin `json:"checkin"`
	Workout           *WorkoutDay     `json:"workout,omitempty"`
}

func GenerateAdaptiveWorkout(c *gin.Context) {
	var request WorkoutRequest

	if err := c.ShouldBindJSON(&request); err != nil || request.UserID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Valid user_id is required",
		})
		return
	}

	// 1. Determine the scheduled workout date.
	// Use schedule_date for testing different weekdays.
	// If omitted, use the current local date.
	scheduleDate := strings.TrimSpace(c.Query("schedule_date"))

	var selectedDate time.Time

	if scheduleDate == "" {
		selectedDate = time.Now()
	} else {
		parsedDate, err := time.Parse("2006-01-02", scheduleDate)

		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "schedule_date must use YYYY-MM-DD format",
			})
			return
		}

		selectedDate = parsedDate
	}

	today := selectedDate.Weekday().String()

	// 2. Retrieve today's actual check-in.
	var checkin AdaptiveCheckin
	var wantsWorkout int

	err := DB.QueryRow(`
		SELECT
			id,
			user_id,
			checkin_date,
			energy_level,
			mood,
			soreness_level,
			available_minutes,
			wants_workout
		FROM daily_checkins
		WHERE user_id = ?
		  AND checkin_date = ?
	`, request.UserID,selectedDate.Format("2006-01-02")).Scan(
		&checkin.ID,
		&checkin.UserID,
		&checkin.CheckinDate,
		&checkin.EnergyLevel,
		&checkin.Mood,
		&checkin.SorenessLevel,
		&checkin.AvailableMinutes,
		&wantsWorkout,
	)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Please complete today's check-in first.",
		})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to retrieve today's check-in.",
		})
		return
	}

	checkin.WantsWorkout = wantsWorkout == 1

	// 3. Retrieve user fitness profile.
	var profile UserProfile

	err = DB.QueryRow(`
		SELECT
			user_id,
			fitness_goal,
			experience_level,
			workout_location,
			available_days,
			workout_duration,
			equipment,
			exercise_limitations
		FROM user_profiles
		WHERE user_id = ?
	`, request.UserID).Scan(
		&profile.UserID,
		&profile.FitnessGoal,
		&profile.ExperienceLevel,
		&profile.WorkoutLocation,
		&profile.AvailableDays,
		&profile.WorkoutDuration,
		&profile.Equipment,
		&profile.ExerciseLimitations,
	)

	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Please complete fitness onboarding first.",
		})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to retrieve fitness profile.",
		})
		return
	}

	// 4. Respect the user's decision not to work out.
	if !checkin.WantsWorkout {
		writeAdaptiveRestResponse(c, request.UserID, checkin,
			"Rest day",
			"You chose not to work out today. Take a break and resume your plan when you're ready.",
			[]string{"Workout skipped based on your check-in."},
		)
		return
	}

	// 5. Apply conservative recovery rules.
	if checkin.EnergyLevel == 1 {
		writeAdaptiveRestResponse(c, request.UserID, checkin,
			"Recovery recommended",
			"Your energy is very low today. Rest is a reasonable choice. You can resume your scheduled workout when you feel ready.",
			[]string{"Very low energy level."},
		)
		return
	}

	if checkin.SorenessLevel >= 4 {
		writeAdaptiveRestResponse(c, request.UserID, checkin,
			"Recovery recommended",
			"Your soreness level is high. Avoid loading sore muscles today. Consider rest and resume when soreness improves.",
			[]string{"High reported soreness level."},
		)
		return
	}

	// 6. Generate the existing weekly workout plan.
	availableExercises := GetAvailableExercises(profile.Equipment)

	if len(availableExercises) == 0 {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error": "No suitable exercises found for your equipment.",
		})
		return
	}

	plan, err := BuildWorkoutPlan(profile, availableExercises)
	if err != nil {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error":   "Could not generate the scheduled workout.",
			"details": err.Error(),
		})
		return
	}

	// 7. Find the workout scheduled for the selected weekday.
	var scheduledSession *WorkoutDay

	for i := range plan.Sessions {
		if strings.EqualFold(plan.Sessions[i].Day, today) {
			scheduledSession = &plan.Sessions[i]
			break
		}
	}

	// Do not invent an extra workout on an unscheduled day.
	if scheduledSession == nil {
		writeAdaptiveRestResponse(c, request.UserID, checkin,
			"Scheduled rest day",
			fmt.Sprintf("Today is %s, and your weekly plan has no scheduled workout today. Enjoy your recovery day.", today),
			[]string{"No workout is scheduled for today."},
		)
		return
	}

	// Work on a copy of the scheduled session.
	adapted := *scheduledSession
	adapted.Exercises = append([]WorkoutExercise{}, scheduledSession.Exercises...)

	var reasons []string

	// 8. Reduce intensity when energy is moderate.
	if checkin.EnergyLevel <= 3 {
		for i := range adapted.Exercises {
			exercise := &adapted.Exercises[i]

			if exercise.Sets > 1 {
				exercise.Sets--
				exercise.RestSeconds = 45
			}
		}

		reasons = append(reasons,
			"Reduced strength training volume because your energy is moderate.")
	}

	// 9. Fit the workout into the time available.
	timeLimit := checkin.AvailableMinutes

	if timeLimit <= 0 {
		writeAdaptiveRestResponse(c, request.UserID, checkin,
			"Recovery recommended",
			"You have no workout time available today. Resume your schedule when you have time.",
			[]string{"No workout time available."},
		)
		return
	}

	if CalculateWorkoutDuration(adapted) > timeLimit {
		// Remove main exercises from the end until the session fits.
		// Always retain warm-up and cool-down.
		for CalculateWorkoutDuration(adapted) > timeLimit {
			removeIndex := -1

			for i := len(adapted.Exercises) - 1; i >= 0; i-- {
				exercise := adapted.Exercises[i]

				if isMainWorkoutExercise(exercise, availableExercises) {
					removeIndex = i
					break
				}
			}

			if removeIndex == -1 {
				break
			}

			adapted.Exercises = append(
				adapted.Exercises[:removeIndex],
				adapted.Exercises[removeIndex+1:]...,
			)
		}

		if !hasMainWorkoutExercise(adapted, availableExercises) ||
			CalculateWorkoutDuration(adapted) > timeLimit {
			writeAdaptiveRestResponse(c, request.UserID, checkin,
				"Recovery recommended",
				"Your available time is too short for a safe complete workout with warm-up and cool-down. Consider resting today.",
				[]string{"Available time is insufficient for a complete session."},
			)
			return
		}

		reasons = append(reasons,
			fmt.Sprintf("Shortened the session to fit your available %d minutes.", timeLimit))
	}

	// 10. Recalculate actual duration.
	adapted.TotalMinutes = CalculateWorkoutDuration(adapted)

	if len(reasons) == 0 {
		reasons = append(reasons,
			"Your energy and soreness levels support your scheduled workout.")
	}

	response := AdaptiveWorkoutResponse{
		UserID:            request.UserID,
		Status:            "adapted",
		Message:           "Your scheduled workout has been personalized using today's check-in.",
		WorkoutDay:        today,
		AdaptationReasons: reasons,
		Checkin:           checkin,
		Workout:           &adapted,
	}

	c.JSON(http.StatusOK, response)
}

func isMainWorkoutExercise(
	exercise WorkoutExercise,
	availableExercises []Exercise,
) bool {
	for _, catalogueExercise := range availableExercises {
		if strings.EqualFold(
			catalogueExercise.Name,
			exercise.Name,
		) {
			return isMainExercise(catalogueExercise)
		}
	}

	return false
}

func hasMainWorkoutExercise(
	session WorkoutDay,
	availableExercises []Exercise,
) bool {
	for _, exercise := range session.Exercises {
		if isMainWorkoutExercise(exercise, availableExercises) {
			return true
		}
	}

	return false
}

func writeAdaptiveRestResponse(
	c *gin.Context,
	userID int,
	checkin AdaptiveCheckin,
	status string,
	message string,
	reasons []string,
) {
	c.JSON(http.StatusOK, AdaptiveWorkoutResponse{
		UserID:            userID,
		Status:            "recovery",
		Message:           message,
		AdaptationReasons: reasons,
		Checkin:           checkin,
	})
}
