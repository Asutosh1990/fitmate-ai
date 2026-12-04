package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type ChatRequest struct {
	UserID  int    `json:"user_id" binding:"required"`
	Message string `json:"message" binding:"required"`
}

type ChatCheckinState struct {
	UserID           int
	Step             string
	EnergyLevel      int
	SorenessLevel    int
	Mood             string
	AvailableMinutes int
}

var minutesPattern = regexp.MustCompile(`(?i)(\d{1,3})\s*(minutes?|mins?|min)\b`)

// Main chat endpoint.
func ChatWithAI(c *gin.Context) {
	var request ChatRequest

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "User ID and message are required.",
		})
		return
	}

	if request.UserID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid user ID.",
		})
		return
	}

	request.Message = strings.TrimSpace(request.Message)

	if request.Message == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Message cannot be empty.",
		})
		return
	}

	// Ensure conversation state storage exists.
	if err := ensureChatStateTable(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Unable to initialize chat session.",
		})
		return
	}

	// SAFETY GATE: Check before Ollama or workout processing.
	if isSelfHarmMessage(request.Message) {
		_ = deleteChatCheckinState(request.UserID)

		c.JSON(http.StatusOK, gin.H{
			"user_id":                        request.UserID,
			"message":                        request.Message,
			"response":                       "I'm really sorry things feel this difficult right now. 💜 Your safety matters more than any workout. Please reach out to someone you trust and let them know how you're feeling. Are you in immediate danger or thinking about hurting yourself right now? If you might act on these thoughts, please don't stay alone, move away from anything you could use to hurt yourself, and call 112 in India or go to the nearest emergency department. I'm here to listen.",
			"intent":                         "crisis",
			"safety_escalation":              true,
			"workout_recommendation_blocked": true,
		})
		return
	}

	// Retrieve the user's existing fitness profile.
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
				"error": "Fitness profile not found. Please complete onboarding first.",
			})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to retrieve fitness profile.",
		})
		return
	}

	// Retrieve the current check-in conversation state.
	state, stateExists, err := getChatCheckinState(request.UserID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Unable to retrieve chat session.",
		})
		return
	}

	// Exhaustion outside the energy question should prioritize recovery.
	// During the energy question, "exhausted" is accepted as an energy answer.
	if isRecoveryMessage(request.Message) &&
		(!stateExists || state.Step != "energy") {

		if stateExists {
			_ = deleteChatCheckinState(request.UserID)
		}

		c.JSON(http.StatusOK, gin.H{
			"user_id":                        request.UserID,
			"message":                        request.Message,
			"profile":                        profile,
			"response":                       "Thanks for telling me. 💜 Let's not push through exhaustion today. Skip the workout and prioritize rest, hydration and recovery. You can return to your plan when you feel ready. If your exhaustion is severe, unusual or accompanied by concerning symptoms, consider getting medical advice.",
			"intent":                         "recovery",
			"workout_recommendation_blocked": true,
		})
		return
	}

	// Continue an existing check-in.
	if stateExists {
		handleCheckinConversation(c, request, profile, state)
		return
	}

	// Start a check-in when the user asks for a workout.
	if isWorkoutRecommendationRequest(request.Message) {
		state = ChatCheckinState{
			UserID:           request.UserID,
			Step:             "energy",
			AvailableMinutes: extractAvailableMinutes(request.Message),
		}

		if err := saveChatCheckinState(state); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "Unable to start your wellness check-in.",
			})
			return
		}

		response := "Absolutely! 💜 Before I recommend your workout, let's do a quick wellness check-in.\n\nHow is your energy level today?\n\nYou can answer from 1 (very low) to 5 (excellent), or simply say something like low, okay, good or great."

		c.JSON(http.StatusOK, gin.H{
			"user_id":  request.UserID,
			"message":  request.Message,
			"profile":  profile,
			"response": response,
		})
		return
	}

	// Normal conversations continue through Ollama.
	personalizedPrompt := `
You are FitMate, a friendly and supportive AI fitness coach.

USER FITNESS PROFILE:

Fitness Goal: ` + profile.FitnessGoal + `
Experience Level: ` + profile.ExperienceLevel + `
Workout Location: ` + profile.WorkoutLocation + `
Available Days Per Week: ` + intToString(profile.AvailableDays) + `
Preferred Workout Duration: ` + intToString(profile.WorkoutDuration) + ` minutes
Available Equipment: ` + profile.Equipment + `
Exercise Limitations: ` + profile.ExerciseLimitations + `

USER MESSAGE:
` + request.Message + `

Give a concise, practical, supportive answer.
Do not invent completed wellness check-ins or claim that a workout has been saved.
`

	response, err := AskOllama(personalizedPrompt)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "The AI coach is temporarily unavailable.",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user_id":  request.UserID,
		"message":  request.Message,
		"profile":  profile,
		"response": response,
	})
}

// Create the persistent conversation-state table.
func ensureChatStateTable() error {
	_, err := DB.Exec(`
		CREATE TABLE IF NOT EXISTS fitmate_chat_checkin_states (
			user_id INTEGER PRIMARY KEY,
			step TEXT NOT NULL,
			energy_level INTEGER NOT NULL DEFAULT 0,
			soreness_level INTEGER NOT NULL DEFAULT 0,
			mood TEXT NOT NULL DEFAULT '',
			available_minutes INTEGER NOT NULL DEFAULT 0,
			updated_at TEXT DEFAULT CURRENT_TIMESTAMP
		)
	`)

	return err
}

// Retrieve the current check-in conversation.
func getChatCheckinState(userID int) (ChatCheckinState, bool, error) {
	var state ChatCheckinState

	err := DB.QueryRow(`
		SELECT
			user_id,
			step,
			energy_level,
			soreness_level,
			mood,
			available_minutes
		FROM fitmate_chat_checkin_states
		WHERE user_id = ?
	`, userID).Scan(
		&state.UserID,
		&state.Step,
		&state.EnergyLevel,
		&state.SorenessLevel,
		&state.Mood,
		&state.AvailableMinutes,
	)

	if err == sql.ErrNoRows {
		return state, false, nil
	}

	if err != nil {
		return state, false, err
	}

	return state, true, nil
}

// Insert or update the current conversation state.
func saveChatCheckinState(state ChatCheckinState) error {
	_, err := DB.Exec(`
		INSERT INTO fitmate_chat_checkin_states (
			user_id,
			step,
			energy_level,
			soreness_level,
			mood,
			available_minutes,
			updated_at
		)
		VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(user_id)
		DO UPDATE SET
			step = excluded.step,
			energy_level = excluded.energy_level,
			soreness_level = excluded.soreness_level,
			mood = excluded.mood,
			available_minutes = excluded.available_minutes,
			updated_at = CURRENT_TIMESTAMP
	`,
		state.UserID,
		state.Step,
		state.EnergyLevel,
		state.SorenessLevel,
		state.Mood,
		state.AvailableMinutes,
	)

	return err
}

// Remove a completed or interrupted check-in conversation.
func deleteChatCheckinState(userID int) error {
	_, err := DB.Exec(`
		DELETE FROM fitmate_chat_checkin_states
		WHERE user_id = ?
	`, userID)

	return err
}

// Process the user's answers one at a time.
func handleCheckinConversation(
	c *gin.Context,
	request ChatRequest,
	profile UserProfile,
	state ChatCheckinState,
) {
	answer := strings.TrimSpace(request.Message)

	switch state.Step {

	case "energy":
		level, ok := parseEnergyLevel(answer)

		if !ok {
			sendChatReply(c, request, profile,
				"Please tell me your energy level from 1 to 5, or use low, okay, good, high or great.")
			return
		}

		state.EnergyLevel = level
		state.Step = "soreness"

		if err := saveChatCheckinState(state); err != nil {
			sendChatError(c)
			return
		}

		sendChatReply(c, request, profile,
			"Thanks! 💜 How sore or tired do your muscles feel today?\n\nRate it from 1 (no soreness) to 5 (very sore).")
		return

	case "soreness":
		level, ok := parseSorenessLevel(answer)

		if !ok {
			sendChatReply(c, request, profile,
				"Please rate your muscle soreness from 1 (none) to 5 (very high). You can also say none, slight, moderate or severe.")
			return
		}

		state.SorenessLevel = level
		state.Step = "mood"

		if err := saveChatCheckinState(state); err != nil {
			sendChatError(c)
			return
		}

		sendChatReply(c, request, profile,
			"Got it! How would you describe your mood today?\n\nChoose great, good, okay, low or stressed.")
		return

	case "mood":
		mood, ok := parseMood(answer)

		if !ok {
			sendChatReply(c, request, profile,
				"Please choose one of these mood options: great, good, okay, low or stressed.")
			return
		}

		state.Mood = mood
		state.Step = "minutes"

		if err := saveChatCheckinState(state); err != nil {
			sendChatError(c)
			return
		}

		if state.AvailableMinutes > 0 {
			finishDailyCheckin(c, request, profile, state)
			return
		}

		sendChatReply(c, request, profile,
			"Thanks! One last thing: how many minutes do you have available for exercise today?")
		return

	case "minutes":
		minutes := extractAvailableMinutes(answer)

		// Also accept a plain number such as "20".
		if minutes == 0 {
			plainNumber, err := strconv.Atoi(strings.TrimSpace(answer))
			if err == nil && plainNumber >= 0 && plainNumber <= 180 {
				minutes = plainNumber
			}
		}

		if minutes < 0 || minutes > 180 {
			sendChatReply(c, request, profile,
				"Please enter your available time in minutes, from 0 to 180.")
			return
		}

		state.AvailableMinutes = minutes
		finishDailyCheckin(c, request, profile, state)
		return

	default:
		_ = deleteChatCheckinState(request.UserID)

		sendChatReply(c, request, profile,
			"Let's start a fresh check-in. Would you like a workout recommendation for today?")
		return
	}
}

// Save the completed check-in and generate the adaptive workout.
func finishDailyCheckin(
	c *gin.Context,
	request ChatRequest,
	profile UserProfile,
	state ChatCheckinState,
) {
	wantsWorkout := state.AvailableMinutes > 0

	wantsWorkoutValue := 0
	if wantsWorkout {
		wantsWorkoutValue = 1
	}

	_, err := DB.Exec(`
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
			updated_at = CURRENT_TIMESTAMP
	`,
		request.UserID,
		state.EnergyLevel,
		state.Mood,
		state.SorenessLevel,
		state.AvailableMinutes,
		wantsWorkoutValue,
		"Completed through AI Coach chat",
	)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to save your wellness check-in.",
		})
		return
	}

	_ = deleteChatCheckinState(request.UserID)

	if !wantsWorkout {
		c.JSON(http.StatusOK, gin.H{
			"user_id":  request.UserID,
			"profile":  profile,
			"response": "Your wellness check-in has been saved. 💜 Since you have no workout time available today, let's make recovery your priority. You can return to your plan when you're ready.",
		})
		return
	}

	// Invoke the existing adaptive workout handler.
	body, err := json.Marshal(WorkoutRequest{
		UserID: request.UserID,
	})

	if err != nil {
		sendChatReply(c, request, profile,
			"Your check-in was saved, but I couldn't prepare your workout request. Please try again.")
		return
	}

	recorder := httptest.NewRecorder()
	internalContext, _ := gin.CreateTestContext(recorder)

	today := time.Now().Format("2006-01-02")

	internalContext.Request = httptest.NewRequest(
		http.MethodPost,
		"/api/v1/workouts/adaptive?schedule_date="+today,
		bytes.NewReader(body),
	)

	internalContext.Request.Header.Set("Content-Type", "application/json")

	GenerateAdaptiveWorkout(internalContext)

	if recorder.Code != http.StatusOK {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Your check-in was saved, but your adaptive workout could not be generated.",
		})
		return
	}

	var adaptiveResult AdaptiveWorkoutResponse

	if err := json.Unmarshal(recorder.Body.Bytes(), &adaptiveResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Your check-in was saved, but the workout response could not be processed.",
		})
		return
	}

	response := "Your wellness check-in is complete! 💜\n\n" +
		buildWorkoutChatResponse(adaptiveResult)

	c.JSON(http.StatusOK, gin.H{
		"user_id":         request.UserID,
		"profile":         profile,
		"response":        response,
		"adaptive_result": adaptiveResult,
	})
}

// Detect workout recommendation requests.
func isWorkoutRecommendationRequest(message string) bool {
	message = strings.ToLower(strings.TrimSpace(message))

	workoutTopics := []string{
		"workout",
		"work out",
		"exercise",
		"training session",
		"training plan",
	}

	hasWorkoutTopic := false

	for _, topic := range workoutTopics {
		if strings.Contains(message, topic) {
			hasWorkoutTopic = true
			break
		}
	}

	if !hasWorkoutTopic {
		return false
	}

	triggers := []string{
		"suggest",
		"recommend",
		"give me",
		"show me",
		"plan",
		"today",
		"what should i do",
		"what can i do",
		"start",
		"for me",
	}

	for _, trigger := range triggers {
		if strings.Contains(message, trigger) {
			return true
		}
	}

	return false
}

// Extract a time limit from messages such as "I have 20 minutes".
func extractAvailableMinutes(message string) int {
	match := minutesPattern.FindStringSubmatch(message)

	if len(match) < 2 {
		return 0
	}

	minutes, err := strconv.Atoi(match[1])
	if err != nil || minutes < 0 || minutes > 180 {
		return 0
	}

	return minutes
}

// Normalize short answers.
func normalizeChatAnswer(answer string) string {
	answer = strings.ToLower(strings.TrimSpace(answer))
	answer = strings.Trim(answer, " \t\n\r.,!?")

	if answer == "ok" {
		return "okay"
	}

	return answer
}

// Convert common energy descriptions into a 1–5 scale.
func parseEnergyLevel(answer string) (int, bool) {
	answer = normalizeChatAnswer(answer)

	if value, err := strconv.Atoi(answer); err == nil {
		return value, value >= 1 && value <= 5
	}

	switch answer {
	case "very low", "exhausted", "no energy":
		return 1, true
	case "low", "tired":
		return 2, true
	case "okay", "moderate", "average":
		return 3, true
	case "good", "fine":
		return 4, true
	case "high", "great", "excellent", "energetic":
		return 5, true
	}

	return 0, false
}

// Convert common soreness descriptions into a 1–5 scale.
func parseSorenessLevel(answer string) (int, bool) {
	answer = normalizeChatAnswer(answer)

	if value, err := strconv.Atoi(answer); err == nil {
		return value, value >= 1 && value <= 5
	}

	switch {
	case strings.Contains(answer, "no soreness"),
		strings.Contains(answer, "not sore"),
		answer == "none",
		answer == "no":
		return 1, true

	case strings.Contains(answer, "slight"),
		strings.Contains(answer, "little"),
		strings.Contains(answer, "mild"):
		return 2, true

	case strings.Contains(answer, "moderate"),
		strings.Contains(answer, "some soreness"):
		return 3, true

	case strings.Contains(answer, "high"),
		strings.Contains(answer, "quite sore"):
		return 4, true

	case strings.Contains(answer, "severe"),
		strings.Contains(answer, "very sore"),
		strings.Contains(answer, "extreme"):
		return 5, true
	}

	return 0, false
}

// Validate mood against the existing check-in options.
func parseMood(answer string) (string, bool) {
	answer = normalizeChatAnswer(answer)

	validMoods := map[string]bool{
		"great":    true,
		"good":     true,
		"okay":     true,
		"low":      true,
		"stressed": true,
	}

	if validMoods[answer] {
		return answer, true
	}

	return "", false
}

// First-pass self-harm phrase detection.
// This is a safety gate, not a complete clinical risk assessment.
func isSelfHarmMessage(message string) bool {
	message = strings.ToLower(strings.TrimSpace(message))

	negations := []string{
		"don't want to die",
		"do not want to die",
		"don't want to kill myself",
		"do not want to kill myself",
		"not thinking about suicide",
		"not suicidal",
	}

	for _, phrase := range negations {
		if strings.Contains(message, phrase) {
			return false
		}
	}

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

// Detect exhaustion and other messages that should prioritize recovery.
func isRecoveryMessage(message string) bool {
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

// Return a normal chat reply.
func sendChatReply(
	c *gin.Context,
	request ChatRequest,
	profile UserProfile,
	response string,
) {
	c.JSON(http.StatusOK, gin.H{
		"user_id":  request.UserID,
		"message":  request.Message,
		"profile":  profile,
		"response": response,
	})
}

func sendChatError(c *gin.Context) {
	c.JSON(http.StatusInternalServerError, gin.H{
		"error": "Unable to save your check-in progress. Please try again.",
	})
}

// Convert a structured adaptive result into a readable chat response.
func buildWorkoutChatResponse(result AdaptiveWorkoutResponse) string {
	var response strings.Builder

	if result.Status == "recovery" {
		response.WriteString("Hey! 💜 Let's listen to your body today.\n\n")
		response.WriteString(result.Message)

		if len(result.AdaptationReasons) > 0 {
			response.WriteString("\n\n**Why this recommendation?**")

			for _, reason := range result.AdaptationReasons {
				response.WriteString("\n- ")
				response.WriteString(reason)
			}
		}

		return response.String()
	}

	if result.Workout == nil {
		return "I couldn't find a workout for today. Let's check your weekly plan."
	}

	response.WriteString("Great! 💪 Here's your personalized workout for today.\n\n")

	response.WriteString(
		fmt.Sprintf(
			"**%s — %s**\n",
			result.WorkoutDay,
			result.Workout.Purpose,
		),
	)

	response.WriteString(
		fmt.Sprintf(
			"Estimated duration: %d minutes\n\n",
			result.Workout.TotalMinutes,
		),
	)

	response.WriteString("### Your exercises\n")

	for i, exercise := range result.Workout.Exercises {
		response.WriteString(
			fmt.Sprintf("\n**%d. %s**\n", i+1, exercise.Name),
		)

		if exercise.DurationMinutes > 0 {
			response.WriteString(
				fmt.Sprintf("- Duration: %d minutes\n", exercise.DurationMinutes),
			)
		}

		if exercise.Sets > 0 {
			response.WriteString(
				fmt.Sprintf("- Sets: %d\n", exercise.Sets),
			)
		}

		if exercise.Reps > 0 {
			response.WriteString(
				fmt.Sprintf("- Reps: %d\n", exercise.Reps),
			)
		}

		if exercise.Instructions != "" {
			response.WriteString(
				fmt.Sprintf("- %s\n", exercise.Instructions),
			)
		}
	}

	if len(result.AdaptationReasons) > 0 {
		response.WriteString("\n### Your workout adjustments\n")

		for _, reason := range result.AdaptationReasons {
			response.WriteString("- ")
			response.WriteString(reason)
			response.WriteString("\n")
		}
	}

	response.WriteString(
		"\nRemember to warm up, maintain good form and stop if you experience pain. You've got this! 💜",
	)

	return response.String()
}

// Convert integer values to strings.
func intToString(value int) string {
	return strconv.Itoa(value)
}
