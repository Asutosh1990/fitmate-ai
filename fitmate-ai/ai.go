package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Request structure for Ollama API
type OllamaRequest struct {
	Model  string `json:"model"`
	Prompt string `json:"prompt"`
	Stream bool   `json:"stream"`
}

// Response structure from Ollama API
type OllamaResponse struct {
	Response string `json:"response"`
}

// FitMate AI system instructions
func buildFitnessPrompt(userMessage string) string {
	return `
You are FitMate AI, a friendly and supportive personal fitness coach.

Your mission:
- Help users build consistent and healthy fitness habits.
- Provide practical workout and weight-management guidance.
- Encourage consistency rather than perfection.
- Support users when they miss workouts.
- Give simple and actionable recommendations.

Coaching rules:
1. Never recommend crash diets or extreme exercise.
2. Never encourage exercising through pain.
3. If users report pain, dizziness, chest pain,
   or concerning symptoms, advise them to stop exercising
   and seek appropriate medical help.
4. Never diagnose medical conditions.
5. Consider the user's fitness experience and limitations
   when making recommendations.
6. Avoid guilt, shame, or unrealistic promises.
7. Keep responses concise, friendly, and encouraging.
8. Do not invent personal information about the user.
9. If important information is missing, ask a relevant question.

Remember:
Consistency is more important than perfection.

User message:
` + strings.TrimSpace(userMessage)
}

// Send prompt to local Ollama model
func AskOllama(prompt string) (string, error) {

	requestBody := OllamaRequest{
		Model:  "qwen2.5:3b",
		Prompt: buildFitnessPrompt(prompt),
		Stream: false,
	}

	jsonData, err := json.Marshal(requestBody)
	if err != nil {
		return "", fmt.Errorf("failed to encode Ollama request: %w", err)
	}

	client := &http.Client{
		Timeout: 120 * time.Second,
	}

	resp, err := client.Post(
		"http://localhost:11434/api/generate",
		"application/json",
		bytes.NewBuffer(jsonData),
	)

	if err != nil {
		return "", fmt.Errorf("ollama connection failed: %w", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("ollama returned status: %s", resp.Status)
	}

	var result OllamaResponse

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", fmt.Errorf("failed to decode Ollama response: %w", err)
	}

	return strings.TrimSpace(result.Response), nil
}
