package main

import (
	"database/sql"
	"fmt"
	"math"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type WorkoutRequest struct {
	UserID int `json:"user_id" binding:"required"`
}

type WorkoutPlan struct {
	Overview string       `json:"overview"`
	Sessions []WorkoutDay `json:"sessions"`
}

type WorkoutDay struct {
	Day          string            `json:"day"`
	Purpose      string            `json:"purpose"`
	Exercises    []WorkoutExercise `json:"exercises"`
	TotalMinutes int               `json:"total_minutes"`
}

type WorkoutExercise struct {
	Name            string `json:"name"`
	Sets            int    `json:"sets"`
	Reps            int    `json:"reps"`
	DurationMinutes int    `json:"duration_minutes"`
	RestSeconds     int    `json:"rest_seconds"`
	Instructions    string `json:"instructions"`
}

type WorkoutTemplate struct {
	Purpose    string
	Categories []string
}

// Generate workout using Go logic
func GenerateWorkout(c *gin.Context) {
	var request WorkoutRequest

	if err := c.ShouldBindJSON(&request); err != nil || request.UserID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Valid user_id is required",
		})
		return
	}

	// Fetch user fitness profile
	var profile UserProfile

	err := DB.QueryRow(`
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

	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Please complete your fitness onboarding first",
			})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to retrieve fitness profile",
		})
		return
	}

	if profile.AvailableDays <= 0 || profile.AvailableDays > 7 ||
		profile.WorkoutDuration <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid workout days or workout duration in user profile",
		})
		return
	}

	// Filter exercises using selected equipment
	availableExercises := GetAvailableExercises(profile.Equipment)

	if len(availableExercises) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "No suitable exercises found for the available equipment",
		})
		return
	}

	// Generate workout deterministically using Go
	workoutPlan, err := BuildWorkoutPlan(
		profile,
		availableExercises,
	)

	if err != nil {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error":   "Could not generate a valid workout plan",
			"details": err.Error(),
		})
		return
	}

	// Validate the generated plan
	if err := ValidateWorkoutPlan(
		workoutPlan,
		availableExercises,
		profile.AvailableDays,
		profile.WorkoutDuration,
	); err != nil {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error":   "Generated workout failed validation",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user_id":             request.UserID,
		"profile":             profile,
		"available_exercises": availableExercises,
		"weekly_workout_plan": workoutPlan,
	})
}

// Build the complete weekly workout plan
func BuildWorkoutPlan(
	profile UserProfile,
	availableExercises []Exercise,
) (WorkoutPlan, error) {

	days := getWorkoutDays(profile.AvailableDays)

	usedExercises := make(map[string]bool)

	plan := WorkoutPlan{
		Overview: fmt.Sprintf(
			"%d workout sessions designed around your goal: %s.",
			profile.AvailableDays,
			profile.FitnessGoal,
		),
	}

	for i, day := range days {

		template := getWorkoutTemplate(i, profile.AvailableDays)

		session, err := buildWorkoutSession(
			day,
			template,
			profile,
			availableExercises,
			usedExercises,
		)

		if err != nil {
			return WorkoutPlan{}, fmt.Errorf(
				"could not build workout for %s: %w",
				day,
				err,
			)
		}

		plan.Sessions = append(plan.Sessions, session)
	}

	return plan, nil
}

// Select workout days based on the number of available days
func getWorkoutDays(availableDays int) []string {

	schedules := map[int][]string{
		1: {"Monday"},
		2: {"Monday", "Thursday"},
		3: {"Monday", "Wednesday", "Friday"},
		4: {"Monday", "Tuesday", "Thursday", "Saturday"},
		5: {"Monday", "Tuesday", "Wednesday", "Friday", "Saturday"},
		6: {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"},
		7: {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"},
	}

	return schedules[availableDays]
}

// Select workout focus for each session
func getWorkoutTemplate(index int, totalDays int) WorkoutTemplate {

	// One workout day: full body
	if totalDays == 1 {
		return WorkoutTemplate{
			Purpose: "Full Body",
			Categories: []string{
				"Upper Body",
				"Lower Body",
				"Core",
				"Cardio",
			},
		}
	}

	// Two workout days
	if totalDays == 2 {
		if index == 0 {
			return WorkoutTemplate{
				Purpose:    "Upper Body and Core",
				Categories: []string{"Upper Body", "Core"},
			}
		}

		return WorkoutTemplate{
			Purpose:    "Lower Body and Core",
			Categories: []string{"Lower Body", "Core"},
		}
	}

	// Three workout days
	if totalDays == 3 {
		switch index {
		case 0:
			return WorkoutTemplate{
				Purpose:    "Upper Body",
				Categories: []string{"Upper Body", "Core"},
			}
		case 1:
			return WorkoutTemplate{
				Purpose:    "Lower Body",
				Categories: []string{"Lower Body", "Core"},
			}
		default:
			return WorkoutTemplate{
				Purpose:    "Cardio and Core",
				Categories: []string{"Cardio", "Core", "Upper Body", "Lower Body"},
			}
		}
	}

	// Four or more workout days: rotate workout focus
	templates := []WorkoutTemplate{
		{
			Purpose:    "Upper Body",
			Categories: []string{"Upper Body", "Core"},
		},
		{
			Purpose:    "Lower Body",
			Categories: []string{"Lower Body", "Core"},
		},
		{
			Purpose:    "Cardio and Core",
			Categories: []string{"Cardio", "Core", "Upper Body", "Lower Body"},
		},
		{
			Purpose:    "Full Body",
			Categories: []string{"Upper Body", "Lower Body", "Core", "Cardio"},
		},
	}

	return templates[index%len(templates)]
}

// Build one workout session
func buildWorkoutSession(
	day string,
	template WorkoutTemplate,
	profile UserProfile,
	availableExercises []Exercise,
	usedExercises map[string]bool,
) (WorkoutDay, error) {

	warmups := getExercisesByType(availableExercises, "warmup")
	cooldowns := getExercisesByType(availableExercises, "cooldown")

	if len(warmups) == 0 {
		return WorkoutDay{}, fmt.Errorf("no warm-up exercises available")
	}

	if len(cooldowns) == 0 {
		return WorkoutDay{}, fmt.Errorf("no cool-down exercises available")
	}

	// Rotate warm-up and cool-down exercises
	warmup := warmups[0]
	cooldown := cooldowns[0]

	// Start with warm-up
	session := WorkoutDay{
		Day:     day,
		Purpose: template.Purpose,
		Exercises: []WorkoutExercise{
			createWorkoutExercise(warmup, profile),
		},
	}

	// Select suitable main exercises
	candidates := selectMainExercises(
		availableExercises,
		template.Categories,
		usedExercises,
	)

	mainExerciseCount := 0

	for _, exercise := range candidates {

		mainExercise := createWorkoutExercise(exercise, profile)

		session.Exercises = append(session.Exercises, mainExercise)

		// Include cool-down when calculating the total duration
		testSession := session
		testSession.Exercises = append(
			append([]WorkoutExercise{}, session.Exercises...),
			createWorkoutExercise(cooldown, profile),
		)

		duration := CalculateWorkoutDuration(testSession)

		// Remove exercise if it exceeds the user's time limit
		if duration > profile.WorkoutDuration {
			session.Exercises = session.Exercises[:len(session.Exercises)-1]
			continue
		}

		usedExercises[strings.ToLower(exercise.Name)] = true
		mainExerciseCount++

		// Keep sessions manageable
		if mainExerciseCount >= 3 {
			break
		}
	}

	if mainExerciseCount == 0 {
		return WorkoutDay{}, fmt.Errorf(
			"not enough time to fit a main exercise within the %d-minute limit",
			profile.WorkoutDuration,
		)
	}

	// Cool-down must always be last
	session.Exercises = append(
		session.Exercises,
		createWorkoutExercise(cooldown, profile),
	)

	session.TotalMinutes = CalculateWorkoutDuration(session)

	return session, nil
}

// Select exercises matching the requested categories
func selectMainExercises(
	availableExercises []Exercise,
	categories []string,
	usedExercises map[string]bool,
) []Exercise {

	var selected []Exercise
	selectedNames := make(map[string]bool)

	// First select exercises from the preferred categories
	for _, category := range categories {
		for _, exercise := range availableExercises {

			if !strings.EqualFold(exercise.Category, category) {
				continue
			}

			if !isMainExercise(exercise) {
				continue
			}

			key := strings.ToLower(exercise.Name)

			if usedExercises[key] || selectedNames[key] {
				continue
			}

			selected = append(selected, exercise)
			selectedNames[key] = true
		}
	}

	// Fill remaining slots with other unused main exercises
	for _, exercise := range availableExercises {

		if !isMainExercise(exercise) {
			continue
		}

		key := strings.ToLower(exercise.Name)

		if usedExercises[key] || selectedNames[key] {
			continue
		}

		selected = append(selected, exercise)
		selectedNames[key] = true
	}

	// If all exercises have been used, allow exercises to repeat
	if len(selected) == 0 {
		for _, exercise := range availableExercises {
			if isMainExercise(exercise) {
				selected = append(selected, exercise)
			}
		}
	}

	return selected
}

// Check whether an exercise is a main exercise
func isMainExercise(exercise Exercise) bool {
	exerciseType := strings.ToLower(exercise.Type)

	return exerciseType == "strength" || exerciseType == "cardio"
}

// Find exercises by type
func getExercisesByType(
	exercises []Exercise,
	exerciseType string,
) []Exercise {

	var result []Exercise

	for _, exercise := range exercises {
		if strings.EqualFold(exercise.Type, exerciseType) {
			result = append(result, exercise)
		}
	}

	return result
}

// Convert catalogue exercise into workout exercise
func createWorkoutExercise(
	exercise Exercise,
	profile UserProfile,
) WorkoutExercise {

	workoutExercise := WorkoutExercise{
		Name:            exercise.Name,
		Sets:             1,
		Reps:              0,
		DurationMinutes: exercise.Duration,
		RestSeconds:      0,
		Instructions:     exercise.Instructions,
	}

	switch strings.ToLower(exercise.Type) {

	case "strength":
		workoutExercise.Sets = 2
		workoutExercise.Reps = 10
		workoutExercise.RestSeconds = 60

		if !strings.EqualFold(profile.ExperienceLevel, "Beginner") {
			workoutExercise.Sets = 3
		}

	case "cardio":
		workoutExercise.Sets = 1
		workoutExercise.Reps = 0
		workoutExercise.RestSeconds = 0

	case "warmup", "cooldown":
		workoutExercise.Sets = 1
		workoutExercise.Reps = 0
		workoutExercise.RestSeconds = 0
	}

	return workoutExercise
}

// Calculate actual workout duration using Go
func CalculateWorkoutDuration(session WorkoutDay) int {

	totalSeconds := 0

	for _, exercise := range session.Exercises {

		totalSeconds += exercise.DurationMinutes * 60

		// Rest time between strength sets
		if exercise.Sets > 1 {
			totalSeconds += (exercise.Sets - 1) * exercise.RestSeconds
		}
	}

	return int(math.Ceil(float64(totalSeconds) / 60.0))
}

// Validate the generated workout plan
func ValidateWorkoutPlan(
	plan WorkoutPlan,
	availableExercises []Exercise,
	expectedSessions int,
	maxDuration int,
) error {

	if strings.TrimSpace(plan.Overview) == "" {
		return fmt.Errorf("weekly overview is missing")
	}

	if len(plan.Sessions) != expectedSessions {
		return fmt.Errorf(
			"expected %d workout sessions, received %d",
			expectedSessions,
			len(plan.Sessions),
		)
	}

	approvedExercises := make(map[string]Exercise)

	for _, exercise := range availableExercises {
		key := strings.ToLower(strings.TrimSpace(exercise.Name))
		approvedExercises[key] = exercise
	}

	validDays := map[string]bool{
		"monday":    true,
		"tuesday":   true,
		"wednesday": true,
		"thursday":  true,
		"friday":    true,
		"saturday":  true,
		"sunday":    true,
	}

	usedDays := make(map[string]bool)

	for _, session := range plan.Sessions {

		day := strings.ToLower(strings.TrimSpace(session.Day))

		if !validDays[day] {
			return fmt.Errorf("invalid workout day: %s", session.Day)
		}

		if usedDays[day] {
			return fmt.Errorf("duplicate workout day: %s", session.Day)
		}

		usedDays[day] = true

		if strings.TrimSpace(session.Purpose) == "" {
			return fmt.Errorf("workout purpose is missing for %s", session.Day)
		}

		if len(session.Exercises) < 3 {
			return fmt.Errorf("not enough exercises in %s", session.Day)
		}

		hasMainExercise := false

		for i, exercise := range session.Exercises {

			key := strings.ToLower(strings.TrimSpace(exercise.Name))

			approvedExercise, exists := approvedExercises[key]

			if !exists {
				return fmt.Errorf("unapproved exercise: %s", exercise.Name)
			}

			if exercise.DurationMinutes != approvedExercise.Duration {
				return fmt.Errorf("incorrect duration for %s", exercise.Name)
			}

			if exercise.DurationMinutes <= 0 ||
				exercise.Sets <= 0 ||
				exercise.Reps < 0 ||
				exercise.RestSeconds < 0 {
				return fmt.Errorf("invalid exercise values for %s", exercise.Name)
			}

			if strings.TrimSpace(exercise.Instructions) == "" {
				return fmt.Errorf("instructions are missing for %s", exercise.Name)
			}

			exerciseType := strings.ToLower(approvedExercise.Type)

			switch exerciseType {

			case "warmup":
				if i != 0 {
					return fmt.Errorf("warm-up must be first in %s", session.Day)
				}

				if exercise.Sets != 1 || exercise.Reps != 0 || exercise.RestSeconds != 0 {
					return fmt.Errorf("invalid warm-up values for %s", exercise.Name)
				}

			case "strength":
				hasMainExercise = true

				if exercise.Sets > 5 ||
					exercise.Reps < 1 ||
					exercise.Reps > 20 ||
					exercise.RestSeconds > 180 {
					return fmt.Errorf("invalid strength values for %s", exercise.Name)
				}

			case "cardio":
				hasMainExercise = true

				if exercise.Sets != 1 || exercise.Reps != 0 || exercise.RestSeconds != 0 {
					return fmt.Errorf("invalid cardio values for %s", exercise.Name)
				}

			case "cooldown":
				if i != len(session.Exercises)-1 {
					return fmt.Errorf("cool-down must be last in %s", session.Day)
				}

				if exercise.Sets != 1 || exercise.Reps != 0 || exercise.RestSeconds != 0 {
					return fmt.Errorf("invalid cool-down values for %s", exercise.Name)
				}

			default:
				return fmt.Errorf("unknown exercise type for %s", exercise.Name)
			}
		}

		if !hasMainExercise {
			return fmt.Errorf("missing main exercise in %s", session.Day)
		}

		actualDuration := CalculateWorkoutDuration(session)

		if actualDuration > maxDuration {
			return fmt.Errorf(
				"%s exceeds maximum duration: %d minutes, maximum %d",
				session.Day,
				actualDuration,
				maxDuration,
			)
		}

		if session.TotalMinutes != actualDuration {
			return fmt.Errorf("incorrect total duration for %s", session.Day)
		}
	}

	return nil
}
