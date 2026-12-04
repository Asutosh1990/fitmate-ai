package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type User struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

func RegisterUser(c *gin.Context) {
	var user User

	// Read JSON request
	if err := c.ShouldBindJSON(&user); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request",
		})
		return
	}

	// Basic validation
	if user.Name == "" || user.Email == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Name and email are required",
		})
		return
	}

	// Insert user into SQLite
	result, err := DB.Exec(
		"INSERT INTO users (name, email) VALUES (?, ?)",
		user.Name,
		user.Email,
	)

	if err != nil {
		c.JSON(http.StatusConflict, gin.H{
			"error": "User registration failed. Email may already exist.",
		})
		return
	}

	// Get newly created user ID
	id, err := result.LastInsertId()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Could not retrieve user ID",
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "User registered successfully",
		"user": User{
			ID:    int(id),
			Name:  user.Name,
			Email: user.Email,
		},
	})
}
