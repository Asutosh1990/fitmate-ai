package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func CORSMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Origin, Content-Type, Accept, Authorization")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}

func main() {

	ConnectDatabase()
	router := gin.Default()
	router.Use(CORSMiddleware())

	router.POST("/api/v1/users", RegisterUser)
	router.POST("/api/v1/onboarding", SaveOnboarding)
	router.POST("/api/v1/chat", ChatWithAI)
	router.POST("/api/v1/workouts/generate", GenerateWorkout)

	// Daily check-in
	router.POST("/api/v1/checkins", SaveDailyCheckin)
	router.GET("/api/v1/checkins", GetDailyCheckin)

	router.POST("/api/v1/workouts/adaptive", GenerateAdaptiveWorkout)

	router.POST("/api/v1/workouts/history", SaveWorkoutHistory)
	router.GET("/api/v1/workouts/history", GetWorkoutHistory)

	router.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "success",
			"message": "FitMate AI backend is running!",
		})
	})

	router.Run(":8080")
}
