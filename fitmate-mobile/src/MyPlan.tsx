
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Dumbbell,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Play,
  Pause,
  Timer,
  Trophy,
  SkipForward,
  RotateCcw,
  HeartPulse,
  Activity,
  Battery,
  Zap,
  Smile,
  Moon,
  GlassWater,
  Footprints,
  ArrowRight,
  ShieldCheck,
  Brain,
  Flame,
} from "lucide-react";
import "./MyPlan.css";

const API_URL = "http://localhost:8080/api/v1";
const USER_ID = 1;

type Exercise = {
  name: string;
  sets: number;
  reps: number;
  duration_minutes: number;
  rest_seconds: number;
  instructions: string;
};

type WorkoutSession = {
  day: string;
  purpose: string;
  exercises: Exercise[];
  total_minutes: number;
};

type WorkoutResponse = {
  user_id: number;
  profile?: {
    fitness_goal?: string;
    experience_level?: string;
    available_days?: number;
    workout_duration?: number;
  };
  weekly_workout_plan: {
    overview?: string;
    sessions: WorkoutSession[];
  };
};

type AdaptiveWorkoutResponse = {
  user_id: number;
  status: string;
  message: string;
  workout_day?: string;
  adaptation_reasons?: string[];
  checkin?: {
    energy_level: number;
    mood: string;
    soreness_level: number;
    available_minutes: number;
  };
  workout?: WorkoutSession;
};

type Mood = "great" | "good" | "okay" | "low" | "stressed";

const energyOptions = [
  { value: 1, emoji: "😴", label: "Exhausted", description: "Need an easy day" },
  { value: 2, emoji: "😕", label: "Low", description: "Not at my best" },
  { value: 3, emoji: "🙂", label: "Okay", description: "Can do something" },
  { value: 4, emoji: "😊", label: "Good", description: "Feeling ready" },
  { value: 5, emoji: "⚡", label: "Amazing", description: "Full of energy" },
];

const moodOptions: { value: Mood; emoji: string; label: string }[] = [
  { value: "great", emoji: "😄", label: "Great" },
  { value: "good", emoji: "🙂", label: "Good" },
  { value: "okay", emoji: "😐", label: "Okay" },
  { value: "low", emoji: "😔", label: "Low" },
  { value: "stressed", emoji: "😣", label: "Stressed" },
];

const sorenessOptions = [
  { value: 1, label: "None" },
  { value: 2, label: "Mild" },
  { value: 3, label: "Moderate" },
  { value: 4, label: "High" },
  { value: 5, label: "Severe" },
];

const timeOptions = [10, 15, 20, 30, 45, 60];

function getTodayDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}

function formatDay(day: string) {
  return day.charAt(0).toUpperCase() + day.slice(1);
}

export default function MyPlan({ onBack }: { onBack: () => void }) {
  const [plan, setPlan] = useState<WorkoutResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [adaptiveResult, setAdaptiveResult] =
    useState<AdaptiveWorkoutResponse | null>(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);
  const [adaptiveError, setAdaptiveError] = useState("");

  // Daily wellness check-in
  const [energy, setEnergy] = useState(4);
  const [mood, setMood] = useState<Mood>("good");
  const [soreness, setSoreness] = useState(2);
  const [availableMinutes, setAvailableMinutes] = useState(30);
  const [wantsWorkout, setWantsWorkout] = useState(true);
  const [notes, setNotes] = useState("");

  // Workout session
  const [activeWorkout, setActiveWorkout] =
    useState<WorkoutSession | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [workoutRunning, setWorkoutRunning] = useState(false);
  const [exerciseSeconds, setExerciseSeconds] = useState(0);
  const [restSeconds, setRestSeconds] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const [isResting, setIsResting] = useState(false);
  const [workoutCompleted, setWorkoutCompleted] = useState(false);

  const [showCheckin, setShowCheckin] = useState(true);

  // Load weekly workout plan
  useEffect(() => {
    const loadPlan = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/workouts/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: USER_ID }),
        });

        if (!response.ok) {
          throw new Error("Unable to load your workout plan.");
        }

        const data: WorkoutResponse = await response.json();

        if (!data.weekly_workout_plan?.sessions) {
          throw new Error("The workout plan response is incomplete.");
        }

        setPlan(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading your plan."
        );
      } finally {
        setLoading(false);
      }
    };

    loadPlan();
  }, []);

  // Exercise timer
  useEffect(() => {
    if (!workoutRunning || isResting) return;

    const interval = window.setInterval(() => {
      setExerciseSeconds((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [workoutRunning, isResting]);

  // Rest timer
  useEffect(() => {
    if (!restRunning) return;

    const interval = window.setInterval(() => {
      setRestSeconds((previous) => {
        if (previous <= 1) {
          window.clearInterval(interval);
          setRestRunning(false);
          setIsResting(false);
          setWorkoutRunning(true);
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [restRunning]);

  // Complete exercise when its timer reaches zero
  useEffect(() => {
    if (
      activeWorkout &&
      workoutRunning &&
      !isResting &&
      exerciseSeconds === 0
    ) {
      setWorkoutRunning(false);
    }
  }, [exerciseSeconds, workoutRunning, isResting, activeWorkout]);

  const sessions = plan?.weekly_workout_plan.sessions ?? [];

  const isScheduledRestDay =
    adaptiveResult?.status === "recovery" &&
    (
      adaptiveResult.message.toLowerCase().includes("no scheduled workout") ||
      adaptiveResult.message.toLowerCase().includes("no workout is scheduled")
    );

  const currentExercise =
    activeWorkout?.exercises[currentExerciseIndex];

  const totalExercises = activeWorkout?.exercises.length ?? 0;

  const progress =
    totalExercises > 0
      ? ((currentExerciseIndex + (workoutCompleted ? 1 : 0)) /
          totalExercises) *
        100
      : 0;

  const submitCheckin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setAdaptiveLoading(true);
      setAdaptiveError("");
      setAdaptiveResult(null);

      const checkinResponse = await fetch(`${API_URL}/checkins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: USER_ID,
          energy_level: energy,
          mood,
          soreness_level: soreness,
          available_minutes: availableMinutes,
          wants_workout: wantsWorkout,
          notes,
        }),
      });

      if (!checkinResponse.ok) {
        const data = await checkinResponse.json().catch(() => null);
        throw new Error(data?.error || "Unable to save your check-in.");
      }

      const adaptiveResponse = await fetch(
        `${API_URL}/workouts/adaptive?schedule_date=${getTodayDate()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: USER_ID }),
        }
      );

      if (!adaptiveResponse.ok) {
        const data = await adaptiveResponse.json().catch(() => null);
        throw new Error(data?.error || "Unable to adapt your workout.");
      }

      const result: AdaptiveWorkoutResponse =
        await adaptiveResponse.json();

      setAdaptiveResult(result);
      setShowCheckin(false);
    } catch (err) {
      setAdaptiveError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setAdaptiveLoading(false);
    }
  };

  const startWorkout = (session: WorkoutSession) => {
    if (!session.exercises?.length) return;

    setActiveWorkout(session);
    setCurrentExerciseIndex(0);
    setExerciseSeconds(
      (session.exercises[0].duration_minutes || 1) * 60
    );
    setWorkoutRunning(false);
    setRestRunning(false);
    setIsResting(false);
    setRestSeconds(0);
    setWorkoutCompleted(false);
  };

  const startAdaptiveWorkout = () => {
    if (adaptiveResult?.workout) {
      startWorkout(adaptiveResult.workout);
    }
  };

  const pauseWorkout = () => {
    setWorkoutRunning(false);
  };

  const resumeWorkout = () => {
    if (exerciseSeconds > 0) {
      setWorkoutRunning(true);
    }
  };

  const startRest = () => {
    setWorkoutRunning(false);
    setIsResting(true);
    setRestSeconds(currentExercise?.rest_seconds || 45);
    setRestRunning(true);
  };

  const skipRest = () => {
    setRestRunning(false);
    setIsResting(false);
    setRestSeconds(0);
    setWorkoutRunning(true);
  };

  const nextExercise = () => {
    if (!activeWorkout) return;

    if (currentExerciseIndex >= activeWorkout.exercises.length - 1) {
      setWorkoutRunning(false);
      setRestRunning(false);
      setIsResting(false);
      setWorkoutCompleted(true);
      return;
    }

    const nextIndex = currentExerciseIndex + 1;

    setCurrentExerciseIndex(nextIndex);
    setExerciseSeconds(
      (activeWorkout.exercises[nextIndex].duration_minutes || 1) * 60
    );
    setWorkoutRunning(false);
    setRestRunning(false);
    setIsResting(false);
    setRestSeconds(0);
  };

  const resetWorkout = () => {
    if (!activeWorkout) return;

    setCurrentExerciseIndex(0);
    setExerciseSeconds(
      (activeWorkout.exercises[0].duration_minutes || 1) * 60
    );
    setWorkoutRunning(false);
    setRestRunning(false);
    setIsResting(false);
    setRestSeconds(0);
    setWorkoutCompleted(false);
  };

  const closeWorkout = () => {
    setActiveWorkout(null);
    setWorkoutRunning(false);
    setRestRunning(false);
    setIsResting(false);
    setWorkoutCompleted(false);
  };

  const resetCheckin = () => {
    setAdaptiveResult(null);
    setAdaptiveError("");
    setShowCheckin(true);
  };

  if (loading) {
    return (
      <div className="my-plan-screen">
        <div className="my-plan-loading">
          <div className="loading-icon">
            <RefreshCw size={28} />
          </div>
          <h2>Preparing your plan</h2>
          <p>Your AI coach is organizing your workouts...</p>
        </div>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="my-plan-screen">
        <div className="my-plan-error">
          <button className="back-button" onClick={onBack}>
            <ArrowLeft size={18} /> Back
          </button>
          <Activity size={36} />
          <h2>Couldn't load your plan</h2>
          <p>{error || "Please try again."}</p>
          <button
            className="primary-button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // Active workout screen
  if (activeWorkout) {
    if (workoutCompleted) {
      return (
        <div className="my-plan-screen workout-player-screen">
          <div className="workout-player-header">
            <button className="back-button" onClick={closeWorkout}>
              <ArrowLeft size={18} /> My Plan
            </button>
            <span className="player-label">WORKOUT COMPLETE</span>
          </div>

          <div className="workout-completion">
            <div className="completion-icon">
              <Trophy size={42} />
            </div>
            <span className="section-eyebrow">YOU SHOWED UP</span>
            <h1>That's a win!</h1>
            <p>
              You completed your {activeWorkout.purpose.toLowerCase()} session.
              Every small step builds consistency.
            </p>

            <div className="completion-stats">
              <div>
                <strong>{activeWorkout.exercises.length}</strong>
                <span>Exercises</span>
              </div>
              <div>
                <strong>{activeWorkout.total_minutes}</strong>
                <span>Minutes planned</span>
              </div>
            </div>

            <button className="primary-button" onClick={closeWorkout}>
              Back to My Plan <ArrowRight size={18} />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="my-plan-screen workout-player-screen">
        <div className="workout-player-header">
          <button className="back-button" onClick={closeWorkout}>
            <ArrowLeft size={18} /> Exit workout
          </button>
          <span className="player-label">FITMATE SESSION</span>
        </div>

        <div className="player-content">
          <div className="player-session-info">
            <span className="section-eyebrow">YOUR WORKOUT</span>
            <h1>{activeWorkout.purpose}</h1>
            <p>
              Exercise {currentExerciseIndex + 1} of {totalExercises}
            </p>
          </div>

          <div className="workout-progress-track">
            <div
              className="workout-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          {isResting ? (
            <div className="exercise-timer-card rest-timer-card">
              <div className="timer-icon">
                <HeartPulse size={28} />
              </div>
              <span className="section-eyebrow">RECOVERY TIME</span>
              <h2>Take a breath</h2>
              <div className="large-timer">{formatTime(restSeconds)}</div>
              <p>Relax, hydrate, and get ready for the next exercise.</p>

              <button className="primary-button" onClick={skipRest}>
                Skip rest <SkipForward size={18} />
              </button>
            </div>
          ) : (
            <div className="exercise-timer-card">
              <div className="exercise-number">
                <Dumbbell size={24} />
              </div>

              <span className="section-eyebrow">CURRENT EXERCISE</span>
              <h2>{currentExercise?.name}</h2>

              <div className="large-timer">
                {formatTime(exerciseSeconds)}
              </div>

              <div className="exercise-meta">
                {currentExercise?.sets > 0 && (
                  <span>
                    {currentExercise.sets} sets
                  </span>
                )}
                {currentExercise?.reps > 0 && (
                  <span>
                    {currentExercise.reps} reps
                  </span>
                )}
                <span>
                  {currentExercise?.duration_minutes || 1} min
                </span>
              </div>

              <p className="exercise-instructions">
                {currentExercise?.instructions ||
                  "Move slowly and maintain good form."}
              </p>

              <div className="timer-actions">
                {workoutRunning ? (
                  <button
                    className="secondary-button"
                    onClick={pauseWorkout}
                  >
                    <Pause size={18} /> Pause
                  </button>
                ) : (
                  <button
                    className="primary-button"
                    onClick={resumeWorkout}
                  >
                    <Play size={18} /> Start
                  </button>
                )}

                <button
                  className="secondary-button"
                  onClick={nextExercise}
                >
                  <SkipForward size={18} /> Next
                </button>
              </div>

              <button
                className="rest-button"
                onClick={startRest}
                disabled={workoutRunning === false && exerciseSeconds === 0}
              >
                <Timer size={16} /> Take a rest
              </button>
            </div>
          )}

          <div className="player-exercise-list">
            <h3>Session exercises</h3>
            {activeWorkout.exercises.map((exercise, index) => (
              <div
                key={`${exercise.name}-${index}`}
                className={`player-exercise-row ${
                  index === currentExerciseIndex ? "active" : ""
                } ${index < currentExerciseIndex ? "completed" : ""}`}
              >
                <div className="exercise-list-number">
                  {index < currentExerciseIndex ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    index + 1
                  )}
                </div>
                <div>
                  <strong>{exercise.name}</strong>
                  <span>
                    {exercise.duration_minutes} min
                    {exercise.sets > 0 ? ` · ${exercise.sets} sets` : ""}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <button className="reset-workout-button" onClick={resetWorkout}>
            <RotateCcw size={16} /> Restart workout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-plan-screen my-plan-main-content">
      <header className="my-plan-header">
        <button className="back-button" onClick={onBack}>
          <ArrowLeft size={19} />
        </button>

        <div className="my-plan-header-title">
          <span className="section-eyebrow">YOUR FITNESS JOURNEY</span>
          <h1>My Plan</h1>
        </div>

        <div className="plan-header-icon">
          <CalendarDays size={20} />
        </div>
      </header>

      <main className="my-plan-content">
        <section className="my-plan-hero">
          <div className="plan-hero-glow" />
          <div className="plan-hero-content">
            <span className="section-eyebrow">
              <Sparkles size={14} /> AI GENERATED PLAN
            </span>
            <h2>Your week. Your progress.</h2>
            <p>
              A workout routine designed around your goal of{" "}
              <strong>
                {plan.profile?.fitness_goal || "getting fitter"}
              </strong>
              .
            </p>

            <div className="plan-hero-stats">
              <div>
                <strong>{sessions.length}</strong>
                <span>Sessions</span>
              </div>
              <div>
                <strong>
                  {plan.profile?.workout_duration || 45}m
                </strong>
                <span>Daily limit</span>
              </div>
              <div>
                <strong>
                  {plan.profile?.experience_level || "Beginner"}
                </strong>
                <span>Level</span>
              </div>
            </div>
          </div>
        </section>

        {/* DAILY WELLNESS CHECK-IN */}
        {!adaptiveResult && showCheckin && (
          <section className="redesigned-checkin">
            <div className="redesigned-checkin-header">
              <div className="checkin-heading-icon">
                <HeartPulse size={22} />
              </div>

              <div className="checkin-heading-copy">
                <span className="checkin-eyebrow">
                  YOUR DAILY WELLNESS
                </span>
                <h2>How are you feeling today?</h2>
                <p>Let's adapt your workout to how you feel right now.</p>
              </div>

              <div className="checkin-live-indicator">
                <span /> LIVE
              </div>
            </div>

            <form
              className="redesigned-checkin-form"
              onSubmit={submitCheckin}
            >
              <div className="checkin-question">
                <div className="checkin-question-heading">
                  <Battery size={18} />
                  <div>
                    <strong>What's your energy like?</strong>
                    <span>Be honest. Your plan will adjust.</span>
                  </div>
                </div>

                <div className="energy-options">
                  {energyOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={`energy-option ${
                        energy === option.value ? "selected" : ""
                      }`}
                      onClick={() => setEnergy(option.value)}
                    >
                      <span className="energy-emoji">{option.emoji}</span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkin-question">
                <div className="checkin-question-heading">
                  <Smile size={18} />
                  <div>
                    <strong>How's your mood?</strong>
                    <span>Your mental wellness matters too.</span>
                  </div>
                </div>

                <div className="mood-options">
                  {moodOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={`mood-option ${
                        mood === option.value ? "selected" : ""
                      }`}
                      onClick={() => setMood(option.value)}
                    >
                      <span>{option.emoji}</span>
                      <small>{option.label}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkin-question">
                <div className="checkin-question-heading">
                  <Activity size={18} />
                  <div>
                    <strong>Any muscle soreness?</strong>
                    <span>We'll avoid overworking sore muscles.</span>
                  </div>
                </div>

                <div className="soreness-options">
                  {sorenessOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={`soreness-option ${
                        soreness === option.value ? "selected" : ""
                      }`}
                      onClick={() => setSoreness(option.value)}
                    >
                      <span>{option.value}</span>
                      <small>{option.label}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkin-question">
                <div className="checkin-question-heading">
                  <Clock3 size={18} />
                  <div>
                    <strong>How much time do you have?</strong>
                    <span>We'll fit your workout into your day.</span>
                  </div>
                </div>

                <div className="time-options">
                  {timeOptions.map((minutes) => (
                    <button
                      type="button"
                      key={minutes}
                      className={`time-option ${
                        availableMinutes === minutes ? "selected" : ""
                      }`}
                      onClick={() => setAvailableMinutes(minutes)}
                    >
                      {minutes} min
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkin-workout-preference">
                <div className="preference-icon">
                  <Moon size={20} />
                </div>
                <div className="preference-copy">
                  <strong>Do you want to work out today?</strong>
                  <span>
                    Rest is also a productive choice.
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={wantsWorkout}
                  className={`checkin-toggle ${
                    wantsWorkout ? "toggle-on" : ""
                  }`}
                  onClick={() => setWantsWorkout(!wantsWorkout)}
                >
                  <span />
                </button>
              </div>

              <div className="checkin-notes">
                <label htmlFor="wellness-notes">
                  Anything else your coach should know?{" "}
                  <span>Optional</span>
                </label>
                <textarea
                  id="wellness-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="For example: I slept poorly, my legs feel tired..."
                  rows={2}
                />
              </div>

              {adaptiveError && (
                <div className="checkin-error">
                  {adaptiveError}
                </div>
              )}

              <button
                type="submit"
                className="redesigned-submit"
                disabled={adaptiveLoading}
              >
                {adaptiveLoading ? (
                  <>
                    <RefreshCw size={18} className="spin" />
                    Adapting your plan...
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    Let FitMate Adapt My Workout
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <div className="checkin-privacy-note">
                <ShieldCheck size={14} />
                Your responses help FitMate make safer, smarter recommendations.
              </div>
            </form>
          </section>
        )}

        {/* ADAPTIVE RESULT */}
        {adaptiveResult && (
          <section className="adaptive-result-card">
            {adaptiveResult.status === "recovery" ? (
              <div className="redesigned-recovery">
                <div className="recovery-topline">
                  <div className="recovery-ai-label">
                    <Sparkles size={15} />
                    FITMATE AI COACH
                  </div>
                  <div className="recovery-status-pill">
                    <HeartPulse size={14} />
                    RECOVERY MODE
                  </div>
                </div>

                <div className="recovery-robot-card">
                  <div className="recovery-robot-glow" />
                  <img
                    src="/images/fitmate-robot.png"
                    alt="FitMate AI humanoid fitness coach"
                    className="recovery-robot-image"
                  />
                </div>

                <div className="recovery-robot-message">
                  <span className="recovery-eyebrow">
                    A MESSAGE FROM YOUR COACH
                  </span>
                  <h2>
                    {isScheduledRestDay
                      ? "Today is your day to recharge."
                      : "Let's listen to your body."}
                  </h2>
                  <p>{adaptiveResult.message}</p>
                </div>

                <div className="recovery-insight-card">
                  <div className="recovery-insight-icon">
                    <Brain size={20} />
                  </div>
                  <div>
                    <strong>Why this recommendation?</strong>
                    <p>
                      {isScheduledRestDay
                        ? "Your weekly plan has no workout scheduled for today. Use this time to recover and prepare for your next session."
                        : "Your wellness check-in suggests that recovery is the better choice today. Consistency also means knowing when to rest."}
                    </p>
                  </div>
                </div>

                <div className="recovery-tips">
                  <h3>Here's what you can do today</h3>

                  <div className="recovery-tip">
                    <div className="recovery-tip-icon">
                      <GlassWater size={18} />
                    </div>
                    <div>
                      <strong>Stay hydrated</strong>
                      <span>Drink water throughout the day.</span>
                    </div>
                  </div>

                  <div className="recovery-tip">
                    <div className="recovery-tip-icon">
                      <Footprints size={18} />
                    </div>
                    <div>
                      <strong>Gentle movement</strong>
                      <span>Try an easy walk if you feel comfortable.</span>
                    </div>
                  </div>

                  <div className="recovery-tip">
                    <div className="recovery-tip-icon">
                      <Moon size={18} />
                    </div>
                    <div>
                      <strong>Prioritize recovery</strong>
                      <span>Give your body time to rest and recharge.</span>
                    </div>
                  </div>
                </div>

                {adaptiveResult.adaptation_reasons &&
                  adaptiveResult.adaptation_reasons.length > 0 && (
                    <div className="recovery-reasons">
                      <span>CHECK-IN INSIGHTS</span>
                      {adaptiveResult.adaptation_reasons.map(
                        (reason, index) => (
                          <div key={index}>
                            <CheckCircle2 size={15} />
                            {reason}
                          </div>
                        )
                      )}
                    </div>
                  )}

                <button
                  className="recovery-back-button"
                  onClick={resetCheckin}
                >
                  <RotateCcw size={17} />
                  Update my check-in
                </button>

                <div className="recovery-footer-note">
                  <HeartPulse size={14} />
                  Rest is part of progress. We'll be here when you're ready.
                </div>
              </div>
            ) : (
              <div className="redesigned-adaptive">
                <div className="adaptive-success-header">
                  <div className="adaptive-success-icon">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <span className="section-eyebrow">
                      YOUR WORKOUT IS READY
                    </span>
                    <h2>We've adapted your session.</h2>
                  </div>
                </div>

                <p className="adaptive-message">
                  {adaptiveResult.message}
                </p>

                {adaptiveResult.adaptation_reasons &&
                  adaptiveResult.adaptation_reasons.length > 0 && (
                    <div className="adaptive-reasons">
                      {adaptiveResult.adaptation_reasons.map(
                        (reason, index) => (
                          <div key={index}>
                            <CheckCircle2 size={15} />
                            {reason}
                          </div>
                        )
                      )}
                    </div>
                  )}

                {adaptiveResult.workout && (
                  <div className="adaptive-workout-preview">
                    <div className="adaptive-workout-heading">
                      <div>
                        <span className="section-eyebrow">
                          {formatDay(adaptiveResult.workout.day)}
                        </span>
                        <h3>{adaptiveResult.workout.purpose}</h3>
                      </div>
                      <div className="adaptive-duration">
                        <Clock3 size={15} />
                        {adaptiveResult.workout.total_minutes} min
                      </div>
                    </div>

                    <div className="adaptive-exercises">
                      {adaptiveResult.workout.exercises.map(
                        (exercise, index) => (
                          <div
                            className="adaptive-exercise-row"
                            key={`${exercise.name}-${index}`}
                          >
                            <span>{index + 1}</span>
                            <div>
                              <strong>{exercise.name}</strong>
                              <small>
                                {exercise.duration_minutes} min
                                {exercise.sets > 0
                                  ? ` · ${exercise.sets} sets`
                                  : ""}
                              </small>
                            </div>
                            <CheckCircle2 size={17} />
                          </div>
                        )
                      )}
                    </div>

                    <button
                      className="adaptive-start-button"
                      onClick={startAdaptiveWorkout}
                    >
                      <Play size={18} />
                      Start adapted workout
                      <ArrowRight size={18} />
                    </button>
                  </div>
                )}

                <button
                  className="recovery-back-button"
                  onClick={resetCheckin}
                >
                  <RotateCcw size={16} />
                  Update check-in
                </button>
              </div>
            )}
          </section>
        )}

        {/* WEEKLY WORKOUT SCHEDULE */}
        <section className="weekly-schedule-section">
          <div className="section-heading-row">
            <div>
              <span className="section-eyebrow">YOUR SCHEDULE</span>
              <h2>Weekly workouts</h2>
              <p>Small steps. Consistent progress.</p>
            </div>
            <div className="schedule-icon">
              <CalendarDays size={21} />
            </div>
          </div>

          <div className="weekly-workout-list">
            {sessions.map((session, index) => {
              const isExpanded = expandedDay === session.day;

              return (
                <div
                  className={`weekly-workout-card ${
                    isExpanded ? "expanded" : ""
                  }`}
                  key={`${session.day}-${index}`}
                >
                  <button
                    className="weekly-workout-summary"
                    onClick={() =>
                      setExpandedDay(isExpanded ? null : session.day)
                    }
                  >
                    <div className="workout-day-marker">
                      <span>{session.day.slice(0, 3).toUpperCase()}</span>
                      <Dumbbell size={17} />
                    </div>

                    <div className="weekly-workout-info">
                      <strong>{session.purpose}</strong>
                      <span>
                        {session.total_minutes} minutes ·{" "}
                        {session.exercises.length} exercises
                      </span>
                    </div>

                    <div className="weekly-workout-expand">
                      {isExpanded ? (
                        <ChevronUp size={19} />
                      ) : (
                        <ChevronDown size={19} />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="weekly-workout-details">
                      {session.exercises.map((exercise, exerciseIndex) => (
                        <div
                          className="weekly-exercise-row"
                          key={`${exercise.name}-${exerciseIndex}`}
                        >
                          <div className="weekly-exercise-number">
                            {exerciseIndex + 1}
                          </div>
                          <div className="weekly-exercise-info">
                            <strong>{exercise.name}</strong>
                            <span>
                              {exercise.duration_minutes} min
                              {exercise.sets > 0
                                ? ` · ${exercise.sets} sets`
                                : ""}
                              {exercise.reps > 0
                                ? ` · ${exercise.reps} reps`
                                : ""}
                            </span>
                            {exercise.instructions && (
                              <p>{exercise.instructions}</p>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        className="start-session-button"
                        onClick={() => startWorkout(session)}
                      >
                        <Play size={16} />
                        Start this workout
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* DAILY MOTIVATION */}
        <section className="plan-motivation-card">
          <div className="motivation-icon">
            <Flame size={21} />
          </div>
          <div>
            <span className="section-eyebrow">A LITTLE REMINDER</span>
            <h3>Progress, not perfection.</h3>
            <p>
              You don't have to do everything today. Just keep showing up
              in a way that works for you.
            </p>
          </div>
        </section>

        <div className="plan-bottom-space" />
      </main>
    </div>
  );
}
