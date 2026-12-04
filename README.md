# FitMate AI 🤖💪
### Your AI-Powered Adaptive Fitness Coach

FitMate AI is an AI-powered fitness coaching prototype designed to help people stay consistent with their fitness goals.

Instead of following rigid workout schedules, FitMate AI adapts workout recommendations based on the user's fitness goals, experience level, available time, energy, mood, and muscle soreness.

**Core philosophy: Fitness should adapt to your life — not the other way around.**

---

## ✨ Features

- **User Onboarding:** Capture fitness goals, experience level, workout preferences, and limitations.
- **Personalized Workout Plans:** Generate workout plans based on user profiles.
- **Daily Wellness Check-ins:** Understand energy, mood, soreness, and available workout time.
- **Adaptive Workouts:** Adjust workout recommendations based on daily check-in responses.
- **Recovery Recommendations:** Suggest recovery or rest when workout conditions indicate it may be appropriate.
- **AI Fitness Coach:** Interact with an AI-powered conversational fitness assistant.
- **Workout History:** Track completed workouts and exercise activity.

> Note: FitMate AI is a working prototype developed as part of the Product Space Sprint III assignment. Some advanced capabilities, such as missed-workout rescheduling and travel-based workout adaptation, are planned enhancements.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Go, Gin |
| Database | SQLite |
| AI Integration | Ollama, Qwen 2.5 3B |
| API Communication | REST APIs |
| Styling | CSS |

---

## 📁 Project Structure

The repository is organized into two main applications:

```text
FitMate-AI/
├── fitmate-ai/              # Go backend
│   ├── main.go
│   ├── database.go
│   ├── checkin.go
│   ├── chat.go
│   └── go.mod
├── fitmate-website/         # React frontend
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
└── README.md
```

*The folder names above assume the backend and frontend are committed as separate folders in the same repository. Adjust them if your GitHub repository uses a different structure.*

---

## 📋 Prerequisites

Install the following before setting up the project:

1. **Git** – To clone the repository.
2. **Go** – To run the backend.
3. **Node.js and npm** – To run the frontend.
4. **Ollama** – To run the local AI model.

Verify the installations:

```powershell
git --version
go version
node --version
npm --version
ollama --version
```

---

## 🚀 Getting Started

### Step 1: Clone the Repository

Open PowerShell or a terminal and run:

```powershell
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

Navigate into the project:

```powershell
cd FitMate-AI
```

Replace the repository URL with your actual GitHub repository URL.

### Step 2: Set Up the Backend

Navigate to the backend folder:

```powershell
cd fitmate-ai
```

Download the Go dependencies:

```powershell
go mod download
```

Run the backend:

```powershell
go run .
```

The backend should start at:

```text
http://localhost:8080
```

Check the backend health endpoint in your browser or API client:

```text
http://localhost:8080/
```

Expected response:

```text
FitMate AI backend is running!
```

**Database:** SQLite is used for local data storage. The application creates or initializes its database when the backend starts, based on the database initialization code.

If your project uses a different database initialization path, follow the configuration in `database.go`.

### Step 3: Set Up Ollama

Download and install Ollama:

https://ollama.com/

Pull the AI model used by the project:

```powershell
ollama pull qwen2.5:3b
```

Verify that the model is available:

```powershell
ollama list
```

Start Ollama if it is not already running:

```powershell
ollama serve
```

Ollama normally exposes its local API at:

```text
http://localhost:11434
```

Keep Ollama running while using AI-powered features.

### Step 4: Set Up the Frontend

Open a **new terminal window**.

Navigate to the frontend folder:

```powershell
cd FitMate-AI/fitmate-website
```

Install dependencies:

```powershell
npm install
```

Start the development server:

```powershell
npm run dev
```

The frontend should be available at:

```text
http://localhost:5173
```

---

## ▶️ Running the Application

Start all three services:

| Service | Command | URL |
|---|---|---|
| Go Backend | `go run .` | `http://localhost:8080` |
| Ollama | `ollama serve` | `http://localhost:11434` |
| React Frontend | `npm run dev` | `http://localhost:5173` |

Once all services are running, open:

**http://localhost:5173**

You can now register a user, complete onboarding, generate workout plans, interact with the AI coach, and try the adaptive check-in experience.

---

## 🔄 Application Workflow

1. User registers and completes onboarding.
2. FitMate AI captures the user's fitness profile.
3. The system generates a personalized workout plan.
4. User completes a daily wellness check-in.
5. The backend evaluates the user's current workout context.
6. An adaptive workout or recovery recommendation is generated.
7. The AI Coach provides conversational fitness guidance.
8. Completed workouts are stored in workout history.

---

## 🔌 Backend API Overview

The backend exposes REST APIs under `/api/v1`.

| Feature | Endpoint | Method |
|---|---|---|
| User Registration | `/api/v1/users` | POST |
| User Onboarding | `/api/v1/onboarding` | POST |
| AI Coach Chat | `/api/v1/chat` | POST |
| Generate Workout | `/api/v1/workouts/generate` | POST |
| Daily Check-in | `/api/v1/checkins` | POST |
| Adaptive Workout | `/api/v1/workouts/adaptive` | GET |
| Workout History | `/api/v1/workouts/history` | GET |

For request and response formats, refer to the corresponding Go handler files.

---

## 🧪 Troubleshooting

### 1. Backend is not starting

Check whether Go is installed:

```powershell
go version
```

Download dependencies again:

```powershell
go mod tidy
```

Then restart:

```powershell
go run .
```

### 2. Frontend is not starting

Try reinstalling dependencies:

```powershell
npm install
npm run dev
```

If PowerShell blocks `npm.ps1` because of execution policy restrictions, use:

```powershell
npm.cmd install
npm.cmd run dev
```

### 3. AI Coach is not responding

Check whether Ollama is running:

```powershell
ollama list
```

Verify that the model exists:

```powershell
ollama run qwen2.5:3b
```

Also verify that the backend is configured to use the same model name and Ollama URL.

### 4. Frontend cannot communicate with backend

Make sure:

- Backend is running on port `8080`.
- Frontend is running on port `5173`.
- Backend CORS configuration allows the frontend origin.
- Frontend API configuration points to `http://localhost:8080`.

### 5. Database issues

Check the database initialization logic in `database.go` and ensure the application has permission to create and write to its database directory.

---

## 🔮 Future Enhancements

- Missed-workout rescheduling.
- Travel-aware workout recommendations.
- Progress analytics and consistency streaks.
- Personalized motivation.
- Voice-based AI coaching.
- Expanded exercise safety validation and testing.

---

## 🎯 Project Objective

The goal of FitMate AI is to solve a common fitness problem: people often abandon their routines when everyday life gets busy.

By combining AI-powered coaching, daily wellness check-ins, and adaptive workout recommendations, FitMate AI explores a more flexible and sustainable approach to fitness.

**Consistency over perfection. 💜**

---

## 👨‍💻 Development

Developed as part of the **Product Space – Sprint III Product Management Fellowship assignment**.

**Project:** FitMate AI  
**Category:** AI Fitness / Health & Wellness  
**Status:** Working Prototype
