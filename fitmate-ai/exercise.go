package main

import "strings"

type Exercise struct {
	Name              string   `json:"name"`
	Category          string   `json:"category"`
	Type              string   `json:"type"`
	RequiredEquipment []string `json:"required_equipment"`
	Difficulty        string   `json:"difficulty"`
	Duration          int      `json:"duration_minutes"`
	Instructions      string   `json:"instructions"`
}

var ExerciseCatalogue = []Exercise{

	// Cardio exercises
	{
		Name:              "Treadmill Walking",
		Category:          "Cardio",
		Type:              "cardio",
		RequiredEquipment: []string{"Treadmill"},
		Difficulty:        "Beginner",
		Duration:          10,
		Instructions:      "Walk at a comfortable pace.",
	},
	{
		Name:              "Treadmill Incline Walking",
		Category:          "Cardio",
		Type:              "cardio",
		RequiredEquipment: []string{"Treadmill"},
		Difficulty:        "Beginner",
		Duration:          10,
		Instructions:      "Walk at a gentle incline if comfortable.",
	},

	// Upper body
	{
		Name:              "Dumbbell Chest Press",
		Category:          "Upper Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells", "Bench"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Lie on a bench and press dumbbells upward with controlled movement.",
	},
	{
		Name:              "Dumbbell Bicep Curl",
		Category:          "Upper Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Curl dumbbells toward your shoulders without swinging your body.",
	},
	{
		Name:              "Dumbbell Shoulder Press",
		Category:          "Upper Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Press light dumbbells overhead with controlled movement.",
	},
	{
		Name:              "Dumbbell Bent Over Row",
		Category:          "Upper Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Hinge at your hips and pull dumbbells toward your waist while keeping your back neutral.",
	},

	// Lower body
	{
		Name:              "Bodyweight Squat",
		Category:          "Lower Body",
		Type:              "strength",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Lower your hips into a comfortable squat and stand back up.",
	},
	{
		Name:              "Dumbbell Goblet Squat",
		Category:          "Lower Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Hold one dumbbell close to your chest and perform a controlled squat.",
	},
	{
		Name:              "Dumbbell Deadlift",
		Category:          "Lower Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Hinge at the hips and lower dumbbells along your legs with a neutral back.",
	},
	{
		Name:              "Dumbbell Calf Raise",
		Category:          "Lower Body",
		Type:              "strength",
		RequiredEquipment: []string{"Dumbbells"},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Raise your heels slowly and lower them with control.",
	},

	// Core
	{
		Name:              "Standing Knee Raises",
		Category:          "Core",
		Type:              "strength",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "Raise one knee at a time while maintaining balance.",
	},
	{
		Name:              "Bird Dog",
		Category:          "Core",
		Type:              "strength",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          5,
		Instructions:      "On hands and knees, extend opposite arm and leg while maintaining balance.",
	},

	// Warm-up
	{
		Name:              "Arm Circles",
		Category:          "Warm-up",
		Type:              "warmup",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          2,
		Instructions:      "Move your arms in small controlled circles.",
	},
	{
		Name:              "Gentle Marching",
		Category:          "Warm-up",
		Type:              "warmup",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          3,
		Instructions:      "March in place at a comfortable pace.",
	},

	// Cool-down
	{
		Name:              "Hamstring Stretch",
		Category:          "Recovery",
		Type:              "cooldown",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          2,
		Instructions:      "Gently stretch the back of your thigh without bouncing.",
	},
	{
		Name:              "Chest Stretch",
		Category:          "Recovery",
		Type:              "cooldown",
		RequiredEquipment: []string{},
		Difficulty:        "Beginner",
		Duration:          2,
		Instructions:      "Gently stretch your chest without forcing the movement.",
	},
}

// Check whether all required equipment is available
func hasRequiredEquipment(required []string, available []string) bool {
	for _, item := range required {
		found := false

		for _, availableItem := range available {
			if strings.EqualFold(strings.TrimSpace(item), strings.TrimSpace(availableItem)) {
				found = true
				break
			}
		}

		if !found {
			return false
		}
	}

	return true
}

// Return only exercises supported by the user's selected equipment
func GetAvailableExercises(equipment string) []Exercise {
	var available []Exercise

	availableEquipment := strings.Split(equipment, ",")

	for _, exercise := range ExerciseCatalogue {
		if hasRequiredEquipment(exercise.RequiredEquipment, availableEquipment) {
			available = append(available, exercise)
		}
	}

	return available
}
