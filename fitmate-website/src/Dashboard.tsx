
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Dumbbell,
  Flame,
  Heart,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  UserRound,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import AICoach from "./AICoach";
import "./Dashboard.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export type FitnessProfile = {
  name?: string;
  email?: string;
  goal: string;
  experience: string;
  days: string;
  duration: string;
  workoutLocation?: string;
  equipment?: string;
  limitations?: string;
};

type WorkoutExercise = {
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
  exercises: WorkoutExercise[];
  total_minutes: number;
};

type WorkoutPlan = {
  overview: string;
  sessions: WorkoutSession[];
};

type DailyCheckin = {
  id: number;
  user_id: number;
  checkin_date: string;
  energy_level: number;
  mood: string;
  soreness_level: number;
  available_minutes: number;
  wants_workout: boolean;
  notes: string;
};

type WorkoutHistoryItem = {
  id: number;
  user_id: number;
  workout_date: string;
  day: string;
  purpose: string;
  total_minutes: number;
  total_exercises: number;
  completed_count: number;
  completed_exercises: string[];
  completion_status: "completed" | "partial";
};

type WorkoutCompletionSummary = {
  day: string;
  purpose: string;
  totalMinutes: number;
  completedCount: number;
  totalExercises: number;
  completionStatus: "completed" | "partial";
};

type DashboardProps = {
  profile: FitnessProfile;
  onBackToWebsite: () => void;
};

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function getTodayName() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(new Date());
}

function formatMood(mood: string) {
  if (!mood) return "Not recorded";
  return mood.charAt(0).toUpperCase() + mood.slice(1);
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getProgressAnalytics(history: WorkoutHistoryItem[]) {
  const totalCompletedWorkouts = history.filter(
    (item) => item.completion_status === "completed"
  ).length;
  const totalMinutes = history.reduce(
    (sum, item) => sum + (Number(item.total_minutes) || 0),
    0
  );
  const totalExercises = history.reduce(
    (sum, item) => sum + (Number(item.total_exercises) || 0),
    0
  );
  const completedExercises = history.reduce(
    (sum, item) => sum + (Number(item.completed_count) || 0),
    0
  );
  const completionRate = totalExercises > 0
    ? Math.round((completedExercises / totalExercises) * 100)
    : 0;

  const activityByDate = new Map<string, number>();
  history.forEach((item) => {
    if (item.workout_date) {
      activityByDate.set(
        item.workout_date,
        (activityByDate.get(item.workout_date) || 0) + 1
      );
    }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const dateKey = getDateKey(date);
    return {
      dateKey,
      label: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date),
      count: activityByDate.get(dateKey) || 0,
      isToday: index === 6,
    };
  });

  let streak = 0;
  const streakDate = new Date(today);
  // A streak remains active through today, or through yesterday if today's workout is not logged yet.
  if (!activityByDate.has(getDateKey(streakDate))) {
    streakDate.setDate(streakDate.getDate() - 1);
  }
  while (activityByDate.has(getDateKey(streakDate))) {
    streak += 1;
    streakDate.setDate(streakDate.getDate() - 1);
  }

  return {
    totalCompletedWorkouts,
    totalMinutes,
    completionRate,
    currentStreak: streak,
    weeklyActivity,
    weeklyWorkoutCount: weeklyActivity.reduce((sum, day) => sum + day.count, 0),
  };
}

export default function Dashboard({
  profile,
  onBackToWebsite,
}: DashboardProps) {
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [workoutPlan, setWorkoutPlan] = useState<WorkoutPlan | null>(null);
  const [todayCheckin, setTodayCheckin] = useState<DailyCheckin | null>(null);

  const [planLoading, setPlanLoading] = useState(true);
  const [checkinLoading, setCheckinLoading] = useState(true);
  const [planError, setPlanError] = useState("");
  const [checkinError, setCheckinError] = useState("");

  const [activeWorkout, setActiveWorkout] = useState<WorkoutSession | null>(null);
  const [completedExerciseIndexes, setCompletedExerciseIndexes] = useState<number[]>([]);
  const [workoutStartedAt, setWorkoutStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [workoutSaving, setWorkoutSaving] = useState(false);
  const [workoutError, setWorkoutError] = useState("");
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [completionSummary, setCompletionSummary] =
    useState<WorkoutCompletionSummary | null>(null);

  const firstName = profile.name?.trim().split(/\s+/)[0] || "there";
  const userInitial = firstName.charAt(0).toUpperCase();
  const todayName = getTodayName();
  const progressAnalytics = getProgressAnalytics(workoutHistory);
  const weeklyActivityMax = Math.max(
    1,
    ...progressAnalytics.weeklyActivity.map((day) => day.count)
  );

  const navigation = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "AI Coach", icon: MessageCircle },
    { label: "My Plan", icon: CalendarDays },
    { label: "Progress", icon: TrendingUp },
    { label: "Profile", icon: UserRound },
  ];

  async function loadWorkoutHistory() {
    const userId = Number(localStorage.getItem("fitmate-user-id"));

    if (!userId || userId <= 0) {
      setHistoryError("Your account ID was not found. Please complete onboarding again.");
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/workouts/history?user_id=${userId}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load workout history.");
      }

      setWorkoutHistory(Array.isArray(data.history) ? data.history : []);
    } catch (error) {
      setWorkoutHistory([]);
      setHistoryError(
        error instanceof Error ? error.message : "Unable to load workout history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function loadDashboardData() {
    const userId = Number(localStorage.getItem("fitmate-user-id"));

    if (!userId || userId <= 0) {
      setPlanError(
        "Your account ID was not found. Please complete onboarding again."
      );
      setCheckinError(
        "Your account ID was not found. Please complete onboarding again."
      );
      setPlanLoading(false);
      setCheckinLoading(false);
      return;
    }

    setPlanLoading(true);
    setCheckinLoading(true);
    setPlanError("");
    setCheckinError("");

    const planRequest = (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/v1/workouts/generate`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: userId }),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load your workout plan.");
        }

        const plan = data.weekly_workout_plan as WorkoutPlan | undefined;
        setWorkoutPlan(plan || null);

        if (!plan) {
          setPlanError("Your workout plan was not returned by the server.");
        }
      } catch (error) {
        setWorkoutPlan(null);
        setPlanError(
          error instanceof Error
            ? error.message
            : "Unable to load your workout plan."
        );
      } finally {
        setPlanLoading(false);
      }
    })();

    const checkinRequest = (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/v1/checkins?user_id=${userId}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load today's check-in.");
        }

        setTodayCheckin(data.checkin || null);
      } catch (error) {
        setTodayCheckin(null);
        setCheckinError(
          error instanceof Error
            ? error.message
            : "Unable to load today's check-in."
        );
      } finally {
        setCheckinLoading(false);
      }
    })();

    await Promise.all([planRequest, checkinRequest]);
  }

  useEffect(() => {
    void loadDashboardData();
    void loadWorkoutHistory();
  }, []);

  useEffect(() => {
    if (activeSection !== "Active Workout" || workoutStartedAt === null) {
      return;
    }

    const updateElapsedTime = () => {
      setElapsedSeconds(Math.floor((Date.now() - workoutStartedAt) / 1000));
    };

    updateElapsedTime();
    const intervalId = window.setInterval(updateElapsedTime, 1000);
    return () => window.clearInterval(intervalId);
  }, [activeSection, workoutStartedAt]);

  const sessions = workoutPlan?.sessions || [];
  const todaySession =
    sessions.find(
      (session) => session.day.toLowerCase() === todayName.toLowerCase()
    ) || null;

  const totalWorkoutMinutes = sessions.reduce(
    (total, session) => total + (session.total_minutes || 0),
    0
  );

  function startWorkout(session: WorkoutSession) {
    setActiveWorkout(session);
    setCompletedExerciseIndexes([]);
    setWorkoutStartedAt(Date.now());
    setElapsedSeconds(0);
    setWorkoutError("");
    setCompletionSummary(null);
    setActiveSection("Active Workout");
  }

  function toggleExerciseComplete(index: number) {
    setCompletedExerciseIndexes((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index]
    );
  }

  function formatElapsedTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  async function finishWorkout() {
    if (!activeWorkout || workoutSaving) return;

    const userId = Number(localStorage.getItem("fitmate-user-id"));
    if (!userId || userId <= 0) {
      setWorkoutError("Your account ID was not found. Please complete onboarding again.");
      return;
    }

    const totalExercises = activeWorkout.exercises.length;
    const completedExercises = completedExerciseIndexes
      .slice()
      .sort((a, b) => a - b)
      .map((index) => activeWorkout.exercises[index]?.name)
      .filter((name): name is string => Boolean(name));

    const completionStatus =
      completedExercises.length === totalExercises ? "completed" : "partial";

    const totalMinutes = Math.max(
      1,
      Math.round((Date.now() - (workoutStartedAt || Date.now())) / 60000)
    );

    setWorkoutSaving(true);
    setWorkoutError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/workouts/history`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            day: activeWorkout.day,
            purpose: activeWorkout.purpose,
            total_minutes: totalMinutes,
            total_exercises: totalExercises,
            completed_count: completedExercises.length,
            completed_exercises: completedExercises,
            completion_status: completionStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save your workout.");
      }

      setCompletionSummary({
        day: activeWorkout.day,
        purpose: activeWorkout.purpose,
        totalMinutes,
        completedCount: completedExercises.length,
        totalExercises,
        completionStatus,
      });
      setActiveWorkout(null);
      setWorkoutStartedAt(null);
      setActiveSection("Workout Complete");
      await loadWorkoutHistory();
    } catch (error) {
      setWorkoutError(
        error instanceof Error ? error.message : "Unable to save your workout."
      );
    } finally {
      setWorkoutSaving(false);
    }
  }

  function openAICoach() {
    setActiveSection("AI Coach");
  }

  function renderExerciseDetails(exercise: WorkoutExercise, index: number) {
    const hasSets = exercise.sets > 0;

    return (
      <div
        className="fd-plan-exercise-row"
        key={`${exercise.name}-${index}`}
      >
        <div className="fd-plan-exercise-icon">
          <Dumbbell size={16} />
        </div>

        <div className="fd-plan-exercise-info">
          <strong>{exercise.name}</strong>
          <span>
            {hasSets
              ? `${exercise.sets} sets${exercise.reps > 0 ? ` · ${exercise.reps} reps` : ""}`
              : "Timed exercise"}
            {exercise.rest_seconds > 0
              ? ` · ${exercise.rest_seconds}s rest`
              : ""}
          </span>
          {exercise.instructions && (
            <small title={exercise.instructions}>
              {exercise.instructions}
            </small>
          )}
        </div>

        <span className="fd-plan-exercise-time">
          {exercise.duration_minutes > 0
            ? `${exercise.duration_minutes} min`
            : "—"}
        </span>
      </div>
    );
  }

  function renderWorkoutSession(session: WorkoutSession, index: number) {
    const isToday =
      session.day.toLowerCase() === todayName.toLowerCase();

    const dayNumber = WEEKDAYS.indexOf(session.day) + 1;

    return (
      <article
        className={`fd-plan-session-card${isToday ? " is-today" : ""}`}
        key={`${session.day}-${index}`}
      >
        <div className="fd-plan-session-top">
          <div className="fd-plan-day-marker">
            <span>DAY</span>
            <strong>{dayNumber > 0 ? String(dayNumber).padStart(2, "0") : "—"}</strong>
          </div>

          <div className="fd-plan-session-title">
            <div className="fd-plan-session-day">
              <span>{session.day}</span>
              {isToday && (
                <span className="fd-plan-today-tag">
                  <span />
                  TODAY
                </span>
              )}
            </div>
            <h3>{session.purpose}</h3>
            <p>
              {session.exercises.length} exercises in this session
            </p>
          </div>

          <div className="fd-plan-session-time">
            <Clock3 size={15} />
            <strong>{session.total_minutes}</strong>
            <span>min</span>
          </div>
        </div>

        <div className="fd-plan-session-divider" />

        <div className="fd-plan-exercise-list">
          {session.exercises.map(renderExerciseDetails)}
        </div>

        <div className="fd-session-action">
          <button
            className="fd-primary-button"
            onClick={() => startWorkout(session)}
          >
            <Dumbbell size={16} />
            Start workout
            <ArrowRight size={16} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="fit-dashboard">
      <header className="fd-header">
        <a className="fd-brand" href="#dashboard">
          <span className="fd-brand-icon">
            <Activity size={23} />
          </span>
          <span>
            <strong>
              fitmate<span>.ai</span>
            </strong>
            <small>YOUR PERSONAL FITNESS COACH</small>
          </span>
        </a>

        <div className="fd-header-right">
          <span className="fd-agent-status">
            <span />
            AGENT ACTIVE
          </span>

          <button
            className="fd-exit-button"
            onClick={onBackToWebsite}
            title="Back to website"
          >
            <LogOut size={17} />
            <span>Exit</span>
          </button>
        </div>
      </header>

      <div className="fd-layout">
        {/* LEFT SIDEBAR */}
        <aside className="fd-sidebar">
          <span className="fd-sidebar-label">WORKSPACE</span>

          <nav className="fd-navigation">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.label}
                  className={
                    activeSection === item.label
                      ? "fd-nav-item active"
                      : "fd-nav-item"
                  }
                  onClick={() => setActiveSection(item.label)}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                  {item.label === "AI Coach" && (
                    <span className="fd-nav-live" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="fd-sidebar-bottom">
            <div className="fd-sidebar-tip">
              <Sparkles size={19} />
              <strong>Small steps add up.</strong>
              <p>Consistency matters more than perfection.</p>
            </div>

            <div className="fd-user-mini">
              <div className="fd-avatar">{userInitial}</div>
              <div>
                <strong>{firstName}</strong>
                <small>FitMate member</small>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <section className="fd-main">
          {/* DASHBOARD */}
          {activeSection === "Dashboard" && (
            <>
              <div className="fd-welcome">
                <div>
                  <span className="fd-eyebrow">
                    YOUR PERSONAL FITNESS SPACE
                  </span>
                  <h1>
                    Hey {firstName} <span>👋</span>
                  </h1>
                  <p>
                    Ready to make today count? Let's keep building your
                    consistency.
                  </p>
                </div>

                <div className="fd-date-chip">
                  <CalendarDays size={16} />
                  YOUR FITNESS JOURNEY
                </div>
              </div>

              <div className="fd-hero-card">
                <div className="fd-hero-copy">
                  <span className="fd-hero-tag">
                    <Sparkles size={14} /> YOUR TODAY
                  </span>

                  <h2>
                    {planLoading
                      ? "Preparing your workout..."
                      : todaySession
                        ? todaySession.purpose
                        : "Progress starts with showing up."}
                  </h2>

                  <p>
                    {planLoading
                      ? "Your personal workout plan is being loaded."
                      : todaySession
                        ? `${todaySession.total_minutes} minutes planned for today. Your routine is built around your goals.`
                        : "Today is a chance to recover, recharge or talk to your AI Coach about what works for you."}
                  </p>

                  <button
                    className="fd-primary-button"
                    onClick={() =>
                      setActiveSection(todaySession ? "My Plan" : "AI Coach")
                    }
                  >
                    {todaySession ? "View today's workout" : "Talk to my coach"}
                    <ArrowRight size={17} />
                  </button>
                </div>

                <div className="fd-hero-art">
                  <div className="fd-hero-art-glow" />
                  <img
                    src="/images/fitmate-robot.png"
                    alt="FitMate AI fitness coach"
                  />
                  <div className="fd-robot-status">
                    <span />
                    YOUR COACH IS READY
                  </div>
                </div>
              </div>

              <div className="fd-section-heading">
                <div>
                  <span className="fd-eyebrow">YOUR SNAPSHOT</span>
                  <h2>Your fitness overview</h2>
                </div>
                <button
                  className="fd-icon-button"
                  onClick={() => void loadDashboardData()}
                  aria-label="Refresh dashboard data"
                  title="Refresh dashboard data"
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              <div className="fd-stats-grid">
                <article className="fd-stat-card">
                  <div className="fd-stat-icon purple">
                    <Target size={20} />
                  </div>
                  <span>YOUR GOAL</span>
                  <strong>{profile.goal || "Improve fitness"}</strong>
                  <small>Your personal direction</small>
                </article>

                <article className="fd-stat-card">
                  <div className="fd-stat-icon pink">
                    <Flame size={20} />
                  </div>
                  <span>WEEKLY TARGET</span>
                  <strong>{profile.days || "3 days"}</strong>
                  <small>Planned workout days</small>
                </article>

                <article className="fd-stat-card">
                  <div className="fd-stat-icon blue">
                    <Clock3 size={20} />
                  </div>
                  <span>SESSION LENGTH</span>
                  <strong>{profile.duration || "30 minutes"}</strong>
                  <small>Your preferred duration</small>
                </article>

                <article className="fd-stat-card">
                  <div className="fd-stat-icon green">
                    <Activity size={20} />
                  </div>
                  <span>EXPERIENCE</span>
                  <strong>{profile.experience || "Beginner"}</strong>
                  <small>Your starting level</small>
                </article>
              </div>

              <div className="fd-content-grid">
                <section className="fd-panel fd-plan-panel">
                  <div className="fd-panel-heading">
                    <div>
                      <span className="fd-eyebrow">STAY ON TRACK</span>
                      <h3>Your fitness plan</h3>
                    </div>
                    <button
                      className="fd-icon-button"
                      onClick={() => setActiveSection("My Plan")}
                      aria-label="View fitness plan"
                    >
                      <ArrowRight size={18} />
                    </button>
                  </div>

                  <div className="fd-plan-highlight">
                    <div className="fd-plan-icon">
                      <Zap size={22} />
                    </div>
                    <div>
                      <strong>
                        {planLoading
                          ? "Loading your plan"
                          : todaySession
                            ? todaySession.purpose
                            : "Your weekly plan"}
                      </strong>
                      <p>
                        {planLoading
                          ? "Your coach is preparing your routine."
                          : todaySession
                            ? `${todaySession.total_minutes} minutes scheduled today`
                            : "Your next workout is part of your weekly routine."}
                      </p>
                    </div>
                  </div>

                  {planError && (
                    <p className="fd-inline-error">{planError}</p>
                  )}

                  <div className="fd-plan-details">
                    <div>
                      <CalendarDays size={17} />
                      <span>Weekly schedule</span>
                      <strong>{profile.days}</strong>
                    </div>
                    <div>
                      <Clock3 size={17} />
                      <span>Workout duration</span>
                      <strong>{profile.duration}</strong>
                    </div>
                  </div>

                  <button
                    className="fd-text-button"
                    onClick={() => setActiveSection("My Plan")}
                  >
                    Explore my plan <ArrowRight size={16} />
                  </button>
                </section>

                <section className="fd-panel fd-wellness-panel">
                  <div className="fd-panel-heading">
                    <div>
                      <span className="fd-eyebrow">LISTEN TO YOUR BODY</span>
                      <h3>Daily wellness</h3>
                    </div>
                    <div className="fd-wellness-icon">
                      <Heart size={20} />
                    </div>
                  </div>

                  {checkinLoading ? (
                    <p>Loading your daily check-in...</p>
                  ) : todayCheckin ? (
                    <>
                      <p>Your latest check-in for today:</p>
                      <div className="fd-checkin-summary">
                        <span>
                          Energy <strong>{todayCheckin.energy_level}/5</strong>
                        </span>
                        <span>
                          Mood <strong>{formatMood(todayCheckin.mood)}</strong>
                        </span>
                        <span>
                          Soreness{" "}
                          <strong>{todayCheckin.soreness_level}/5</strong>
                        </span>
                        <span>
                          Available time{" "}
                          <strong>{todayCheckin.available_minutes} min</strong>
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        Your energy and recovery matter. Check in with your
                        coach before choosing today's activity.
                      </p>
                      <div className="fd-wellness-prompt">
                        <Sparkles size={17} />
                        <span>How are you feeling today?</span>
                      </div>
                    </>
                  )}

                  {checkinError && (
                    <p className="fd-inline-error">{checkinError}</p>
                  )}

                  <button className="fd-text-button" onClick={openAICoach}>
                    {todayCheckin ? "Chat with my coach" : "Start check-in"}
                    <ArrowRight size={16} />
                  </button>
                </section>
              </div>

              <section className="fd-panel fd-momentum-panel">
                <div className="fd-panel-heading">
                  <div>
                    <span className="fd-eyebrow">ONE DAY AT A TIME</span>
                    <h3>Your consistency journey</h3>
                  </div>
                  <TrendingUp size={21} className="fd-momentum-icon" />
                </div>

                <div className="fd-momentum-content">
                  <div>
                    <strong>Build your momentum.</strong>
                    <p>
                      Your workout history and completed-session tracking
                      will appear here as that feature is added.
                    </p>
                  </div>
                  <div className="fd-momentum-illustration">
                    <Activity size={34} />
                  </div>
                </div>
              </section>
            </>
          )}

          
{/* AI COACH */}
{activeSection === "AI Coach" && (
  <section className="fd-coach-premium">
    <div className="fd-coach-premium-heading">
      <span className="fd-eyebrow">
        YOUR PERSONAL FITNESS PARTNER
      </span>

      <h1>
        Meet your AI Coach <span>✦</span>
      </h1>

      <p>
        A smarter fitness companion that adapts to your goals,
        your energy, and your everyday life.
      </p>
    </div>

    <div className="fd-coach-premium-hero">
      <div className="fd-coach-premium-copy">
        <div className="fd-coach-premium-status">
          <span />
          AI COACH ONLINE
        </div>

        <span className="fd-coach-premium-kicker">
          YOUR JOURNEY. YOUR PACE.
        </span>

        <h2>
          Hey {firstName},
          <br />
          let's make progress
          <br />
          <span>together.</span>
        </h2>

        <p>
          I'm here to help you improve your fitness, adapt your
          workouts, and stay consistent. Whether you have a
          busy day or need time to recover, we'll find a way
          forward.
        </p>

        <div className="fd-coach-premium-goal">
          <Target size={17} />
          <span>YOUR CURRENT GOAL</span>
          <strong>{profile.goal || "Improve fitness"}</strong>
        </div>

        <div className="fd-coach-premium-promise">
          <Sparkles size={16} />
          Progress over perfection. Always.
        </div>
      </div>

      <div className="fd-coach-premium-visual">
        <div className="fd-coach-premium-visual-glow" />
        <div className="fd-coach-premium-halo halo-one" />
        <div className="fd-coach-premium-halo halo-two" />

        <img
          className="fd-coach-premium-image"
          src="/images/fitmate-robot.png"
          alt="FitMate humanoid AI fitness coach"
        />

        <div className="fd-coach-premium-caption">
          <span />
          YOUR COACH IS READY
        </div>
      </div>
    </div>

    <div className="fd-coach-premium-section-heading">
      <div>
        <span className="fd-eyebrow">
          ALWAYS IN YOUR CORNER
        </span>
        <h2>More than a workout plan.</h2>
        <p>
          Your everyday companion for building healthier habits.
        </p>
      </div>
    </div>

    <div className="fd-coach-premium-features">
      <article className="fd-coach-premium-feature">
        <div className="fd-coach-premium-feature-icon">
          <Activity size={21} />
        </div>
        <div>
          <h3>Workout guidance</h3>
          <p>
            Get workout suggestions and practical exercise guidance
            based on your routine.
          </p>
        </div>
      </article>

      <article className="fd-coach-premium-feature">
        <div className="fd-coach-premium-feature-icon pink">
          <Heart size={21} />
        </div>
        <div>
          <h3>Recovery & wellness</h3>
          <p>
            Adjust your training around your energy, soreness,
            and available time.
          </p>
        </div>
      </article>

      <article className="fd-coach-premium-feature">
        <div className="fd-coach-premium-feature-icon blue">
          <Sparkles size={21} />
        </div>
        <div>
          <h3>Motivation & habits</h3>
          <p>
            Build consistency through small, achievable steps
            every day.
          </p>
        </div>
      </article>
    </div>

    <div className="fd-coach-premium-chat-note">
      <div className="fd-coach-premium-chat-icon">
        <MessageCircle size={19} />
      </div>
      <div>
        <strong>Ready when you are.</strong>
        <p>
          Start a conversation with your AI Coach using the chat
          panel on the right.
        </p>
      </div>
      <span className="fd-coach-premium-chat-indicator" />
    </div>
  </section>
)}


          {/* MY PLAN */}
          {activeSection === "My Plan" && (
            <section className="fd-my-plan-page">
              <div className="fd-plan-page-heading">
                <div>
                  <span className="fd-eyebrow">YOUR PERSONAL ROUTINE</span>
                  <h1>My Plan</h1>
                  <p>
                    A weekly routine shaped around your goals, schedule, and
                    fitness level.
                  </p>
                </div>

                <button
                  className="fd-plan-refresh-button"
                  onClick={() => void loadDashboardData()}
                  disabled={planLoading}
                >
                  {planLoading ? (
                    <LoaderCircle size={16} className="fd-loading-spinner" />
                  ) : (
                    <RefreshCw size={16} />
                  )}
                  Refresh plan
                </button>
              </div>

              <div className="fd-plan-overview-card">
                <div className="fd-plan-overview-copy">
                  <span className="fd-plan-overview-kicker">
                    <Sparkles size={14} />
                    BUILT AROUND YOU
                  </span>
                  <h2>Your week, made achievable.</h2>
                  <p>
                    {workoutPlan?.overview ||
                      "Your AI Coach is preparing a routine based on your fitness preferences."}
                  </p>
                </div>

                <div className="fd-plan-overview-art">
                  <div className="fd-plan-overview-art-glow" />
                  <Dumbbell size={46} strokeWidth={1.35} />
                </div>
              </div>

              <div className="fd-plan-metrics">
                <div className="fd-plan-metric">
                  <span className="fd-plan-metric-icon purple">
                    <CalendarDays size={18} />
                  </span>
                  <div>
                    <small>WORKOUT SESSIONS</small>
                    <strong>
                      {planLoading ? "—" : sessions.length}
                    </strong>
                    <span>this week</span>
                  </div>
                </div>

                <div className="fd-plan-metric">
                  <span className="fd-plan-metric-icon pink">
                    <Clock3 size={18} />
                  </span>
                  <div>
                    <small>TOTAL PLANNED TIME</small>
                    <strong>
                      {planLoading ? "—" : totalWorkoutMinutes}
                    </strong>
                    <span>minutes this week</span>
                  </div>
                </div>

                <div className="fd-plan-metric">
                  <span className="fd-plan-metric-icon green">
                    <Target size={18} />
                  </span>
                  <div>
                    <small>YOUR FITNESS GOAL</small>
                    <strong className="fd-plan-goal-metric">
                      {profile.goal}
                    </strong>
                    <span>{profile.experience} level</span>
                  </div>
                </div>
              </div>

              <div className="fd-plan-section-title">
                <div>
                  <span className="fd-eyebrow">YOUR TRAINING SCHEDULE</span>
                  <h2>Weekly workouts</h2>
                </div>
                {!planLoading && workoutPlan && (
                  <span className="fd-plan-count-label">
                    {sessions.length} SESSIONS
                  </span>
                )}
              </div>

              {planLoading && (
                <div className="fd-plan-loading-card">
                  <LoaderCircle
                    size={25}
                    className="fd-loading-spinner"
                  />
                  <div>
                    <strong>Building your weekly plan</strong>
                    <span>
                      Your AI Coach is arranging your workout sessions.
                    </span>
                  </div>
                </div>
              )}

              {!planLoading && planError && (
                <div className="fd-plan-error-card">
                  <div className="fd-plan-error-icon">
                    <Activity size={20} />
                  </div>
                  <div>
                    <strong>We couldn't load your workout plan</strong>
                    <p>{planError}</p>
                    <button
                      className="fd-text-button"
                      onClick={() => void loadDashboardData()}
                    >
                      Try again <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {!planLoading && workoutPlan && sessions.length === 0 && (
                <div className="fd-plan-empty-card">
                  <CalendarDays size={28} />
                  <h3>No workout sessions found</h3>
                  <p>
                    Your coach hasn't returned any sessions for this week yet.
                    Try refreshing your plan.
                  </p>
                </div>
              )}

              {!planLoading && workoutPlan && sessions.length > 0 && (
                <div className="fd-plan-session-list">
                  {sessions.map(renderWorkoutSession)}
                </div>
              )}

              <div className="fd-plan-lower-grid">
                <section className="fd-plan-preferences-card">
                  <div className="fd-plan-lower-heading">
                    <span className="fd-plan-lower-icon">
                      <Target size={18} />
                    </span>
                    <div>
                      <span className="fd-eyebrow">YOUR BASELINE</span>
                      <h3>Training preferences</h3>
                    </div>
                  </div>

                  <div className="fd-plan-preference-row">
                    <span>Fitness goal</span>
                    <strong>{profile.goal}</strong>
                  </div>
                  <div className="fd-plan-preference-row">
                    <span>Experience</span>
                    <strong>{profile.experience}</strong>
                  </div>
                  <div className="fd-plan-preference-row">
                    <span>Days per week</span>
                    <strong>{profile.days}</strong>
                  </div>
                  <div className="fd-plan-preference-row">
                    <span>Preferred duration</span>
                    <strong>{profile.duration}</strong>
                  </div>
                  <div className="fd-plan-preference-row">
                    <span>Workout location</span>
                    <strong>{profile.workoutLocation || "Not specified"}</strong>
                  </div>
                  <div className="fd-plan-preference-row">
                    <span>Equipment</span>
                    <strong>{profile.equipment || "Not specified"}</strong>
                  </div>
                </section>

                <section className="fd-plan-wellness-card">
                  <div className="fd-plan-lower-heading">
                    <span className="fd-plan-lower-icon wellness">
                      <Heart size={18} />
                    </span>
                    <div>
                      <span className="fd-eyebrow">LISTEN TO YOUR BODY</span>
                      <h3>Today's wellness</h3>
                    </div>
                  </div>

                  {checkinLoading ? (
                    <div className="fd-plan-checkin-loading">
                      <LoaderCircle
                        size={18}
                        className="fd-loading-spinner"
                      />
                      <span>Loading your check-in...</span>
                    </div>
                  ) : todayCheckin ? (
                    <>
                      <div className="fd-plan-checkin-grid">
                        <div>
                          <span>Energy</span>
                          <strong>{todayCheckin.energy_level}/5</strong>
                        </div>
                        <div>
                          <span>Mood</span>
                          <strong>{formatMood(todayCheckin.mood)}</strong>
                        </div>
                        <div>
                          <span>Soreness</span>
                          <strong>{todayCheckin.soreness_level}/5</strong>
                        </div>
                        <div>
                          <span>Available time</span>
                          <strong>{todayCheckin.available_minutes} min</strong>
                        </div>
                      </div>
                      <div className="fd-plan-checkin-status">
                        <CheckCircle2 size={16} />
                        Today's check-in is saved
                      </div>
                    </>
                  ) : (
                    <div className="fd-plan-no-checkin">
                      <p>
                        No check-in has been saved today. Tell your coach how
                        you're feeling so your workout can adapt to you.
                      </p>
                      {checkinError && (
                        <small className="fd-inline-error">
                          {checkinError}
                        </small>
                      )}
                      <button
                        className="fd-plan-checkin-button"
                        onClick={openAICoach}
                      >
                        Start today's check-in <ArrowRight size={15} />
                      </button>
                    </div>
                  )}

                  {todayCheckin && (
                    <button
                      className="fd-plan-checkin-button"
                      onClick={openAICoach}
                    >
                      Chat with my coach <ArrowRight size={15} />
                    </button>
                  )}
                </section>
              </div>

              <div className="fd-plan-adaptation-note">
                <span>
                  <Sparkles size={16} />
                </span>
                <p>
                  <strong>Your plan can adapt.</strong> If your energy,
                  schedule, or recovery changes, check in with your AI Coach.
                  Your daily workout can be adjusted to fit how you're feeling.
                </p>
              </div>
            </section>
          )}

          {/* ACTIVE WORKOUT */}
          {activeSection === "Active Workout" && activeWorkout && (
            <section className="fd-active-workout-page">
              <div className="fd-active-workout-heading">
                <div>
                  <span className="fd-eyebrow">YOUR SESSION IS UNDERWAY</span>
                  <h1>{activeWorkout.purpose}</h1>
                  <p>{activeWorkout.day} · Follow each exercise at your own pace.</p>
                </div>
                <div className="fd-workout-timer">
                  <Timer size={19} />
                  <span>{formatElapsedTime(elapsedSeconds)}</span>
                  <small>ELAPSED</small>
                </div>
              </div>

              <div className="fd-workout-progress-card">
                <div className="fd-workout-progress-copy">
                  <strong>
                    {completedExerciseIndexes.length} of {activeWorkout.exercises.length} exercises completed
                  </strong>
                  <span>
                    {activeWorkout.exercises.length > 0
                      ? Math.round((completedExerciseIndexes.length / activeWorkout.exercises.length) * 100)
                      : 0}% complete
                  </span>
                </div>
                <div className="fd-workout-progress-track">
                  <span
                    style={{
                      width: `${activeWorkout.exercises.length > 0
                        ? (completedExerciseIndexes.length / activeWorkout.exercises.length) * 100
                        : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div className="fd-active-exercise-list">
                {activeWorkout.exercises.map((exercise, index) => {
                  const isCompleted = completedExerciseIndexes.includes(index);
                  return (
                    <article
                      className={`fd-active-exercise-card${isCompleted ? " is-completed" : ""}`}
                      key={`${exercise.name}-${index}`}
                    >
                      <div className="fd-active-exercise-number">
                        {String(index + 1).padStart(2, "0")}
                      </div>
                      <div className="fd-active-exercise-info">
                        <span className="fd-eyebrow">EXERCISE {index + 1}</span>
                        <h3>{exercise.name}</h3>
                        <p>
                          {exercise.sets > 0
                            ? `${exercise.sets} sets${exercise.reps > 0 ? ` · ${exercise.reps} reps` : ""}`
                            : "Timed exercise"}
                          {exercise.duration_minutes > 0 ? ` · ${exercise.duration_minutes} min` : ""}
                          {exercise.rest_seconds > 0 ? ` · ${exercise.rest_seconds}s rest` : ""}
                        </p>
                        {exercise.instructions && <small>{exercise.instructions}</small>}
                      </div>
                      <button
                        className="fd-exercise-complete-button"
                        onClick={() => toggleExerciseComplete(index)}
                        aria-pressed={isCompleted}
                      >
                        <CheckCircle2 size={17} />
                        {isCompleted ? "Completed" : "Mark complete"}
                      </button>
                    </article>
                  );
                })}
              </div>

              {workoutError && <p className="fd-inline-error">{workoutError}</p>}

              <div className="fd-active-workout-actions">
                <button
                  className="fd-secondary-button"
                  onClick={() => {
                    setActiveWorkout(null);
                    setWorkoutStartedAt(null);
                    setWorkoutError("");
                    setActiveSection("My Plan");
                  }}
                  disabled={workoutSaving}
                >
                  Leave workout
                </button>
                <button
                  className="fd-primary-button"
                  onClick={() => void finishWorkout()}
                  disabled={workoutSaving}
                >
                  {workoutSaving ? (
                    <LoaderCircle size={17} className="fd-loading-spinner" />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                  {workoutSaving ? "Saving workout..." : "Finish workout"}
                </button>
              </div>
              <p className="fd-workout-save-note">
                Your session will be saved to your workout history when you finish.
              </p>
            </section>
          )}

          {/* WORKOUT COMPLETE */}
          {activeSection === "Workout Complete" && completionSummary && (
            <section className="fd-workout-complete-page">
              <div className="fd-workout-complete-icon">
                <CheckCircle2 size={38} />
              </div>
              <span className="fd-eyebrow">SESSION SAVED</span>
              <h1>Well done, {firstName}!</h1>
              <p>Your workout has been saved. Every completed exercise is a step forward.</p>

              <div className="fd-workout-complete-stats">
                <div>
                  <strong>{completionSummary.completedCount}/{completionSummary.totalExercises}</strong>
                  <span>EXERCISES</span>
                </div>
                <div>
                  <strong>{completionSummary.totalMinutes} min</strong>
                  <span>TIME SPENT</span>
                </div>
                <div>
                  <strong>{completionSummary.completionStatus === "completed" ? "100%" : `${completionSummary.totalExercises > 0 ? Math.round((completionSummary.completedCount / completionSummary.totalExercises) * 100) : 0}%`}</strong>
                  <span>COMPLETION</span>
                </div>
              </div>

              <div className="fd-workout-complete-actions">
                <button
                  className="fd-primary-button"
                  onClick={() => setActiveSection("Progress")}
                >
                  View my progress <ArrowRight size={17} />
                </button>
                <button
                  className="fd-secondary-button"
                  onClick={() => setActiveSection("My Plan")}
                >
                  Back to my plan
                </button>
              </div>
            </section>
          )}

          {/* PROGRESS */}
          {activeSection === "Progress" && (
            <section className="fd-progress-page">
              <div className="fd-progress-heading">
                <div>
                  <span className="fd-eyebrow">EVERY STEP COUNTS</span>
                  <h1>Your progress</h1>
                  <p>Your completed workout sessions, saved from your activity.</p>
                </div>
                <button
                  className="fd-plan-refresh-button"
                  onClick={() => void loadWorkoutHistory()}
                  disabled={historyLoading}
                >
                  {historyLoading ? (
                    <LoaderCircle size={16} className="fd-loading-spinner" />
                  ) : (
                    <RefreshCw size={16} />
                  )}
                  Refresh history
                </button>
              </div>

              <div className="fd-progress-stats">
                <article className="fd-progress-stat-card">
                  <span className="fd-stat-icon purple"><CheckCircle2 size={19} /></span>
                  <small>WORKOUTS COMPLETED</small>
                  <strong>{historyLoading ? "—" : progressAnalytics.totalCompletedWorkouts}</strong>
                  <span className="fd-progress-stat-caption">Fully completed sessions</span>
                </article>
                <article className="fd-progress-stat-card">
                  <span className="fd-stat-icon pink"><Clock3 size={19} /></span>
                  <small>TOTAL WORKOUT TIME</small>
                  <strong>{historyLoading ? "—" : `${progressAnalytics.totalMinutes} min`}</strong>
                  <span className="fd-progress-stat-caption">Time spent moving</span>
                </article>
                <article className="fd-progress-stat-card">
                  <span className="fd-stat-icon green"><Target size={19} /></span>
                  <small>COMPLETION RATE</small>
                  <strong>{historyLoading ? "—" : `${progressAnalytics.completionRate}%`}</strong>
                  <span className="fd-progress-stat-caption">Exercises completed across sessions</span>
                </article>
                <article className="fd-progress-stat-card">
                  <span className="fd-stat-icon orange"><Flame size={19} /></span>
                  <small>CURRENT STREAK</small>
                  <strong>{historyLoading ? "—" : `${progressAnalytics.currentStreak} days`}</strong>
                  <span className="fd-progress-stat-caption">Consecutive days with activity</span>
                </article>
              </div>

              <section className="fd-weekly-activity-panel">
                <div className="fd-weekly-activity-heading">
                  <div>
                    <span className="fd-eyebrow">LAST 7 DAYS</span>
                    <h2>Weekly activity</h2>
                    <p>Your workout rhythm, one day at a time.</p>
                  </div>
                  <div className="fd-weekly-activity-total">
                    <strong>{historyLoading ? "—" : progressAnalytics.weeklyWorkoutCount}</strong>
                    <span>SESSIONS</span>
                  </div>
                </div>
                {historyLoading ? (
                  <div className="fd-weekly-chart-loading">Loading weekly activity...</div>
                ) : (
                  <div className="fd-weekly-chart" role="img" aria-label="Workout sessions for the last seven days">
                    {progressAnalytics.weeklyActivity.map((day) => (
                      <div className="fd-weekly-chart-day" key={day.dateKey}>
                        <div className="fd-weekly-chart-bar-area">
                          <span className="fd-weekly-chart-count">{day.count || ""}</span>
                          <div
                            className={`fd-weekly-chart-bar${day.count > 0 ? " has-activity" : ""}${day.isToday ? " is-today" : ""}`}
                            style={{ height: `${day.count > 0 ? Math.max(16, (day.count / weeklyActivityMax) * 100) : 5}%` }}
                          />
                        </div>
                        <span className={`fd-weekly-chart-label${day.isToday ? " is-today" : ""}`}>{day.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="fd-progress-history-heading">
                <div>
                  <span className="fd-eyebrow">YOUR ACTIVITY</span>
                  <h2>Workout history</h2>
                </div>
              </div>

              {historyLoading ? (
                <div className="fd-progress-empty">
                  <LoaderCircle size={24} className="fd-loading-spinner" />
                  <p>Loading your workout history...</p>
                </div>
              ) : historyError ? (
                <div className="fd-progress-empty">
                  <Activity size={28} />
                  <h3>We couldn't load your history</h3>
                  <p>{historyError}</p>
                  <button className="fd-text-button" onClick={() => void loadWorkoutHistory()}>
                    Try again <ArrowRight size={15} />
                  </button>
                </div>
              ) : workoutHistory.length === 0 ? (
                <div className="fd-progress-empty">
                  <TrendingUp size={32} />
                  <h3>Your progress story starts here.</h3>
                  <p>Complete a workout and it will appear here automatically.</p>
                  <button className="fd-primary-button" onClick={() => setActiveSection("My Plan")}>
                    Explore my plan <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <div className="fd-progress-history-list">
                  {workoutHistory.map((item) => (
                    <article className="fd-progress-history-card" key={item.id}>
                      <div className="fd-progress-history-icon">
                        <Dumbbell size={19} />
                      </div>
                      <div className="fd-progress-history-main">
                        <div className="fd-progress-history-title">
                          <h3>{item.purpose || "Workout session"}</h3>
                          <span className={`fd-history-status ${item.completion_status}`}>
                            {item.completion_status === "completed" ? "Completed" : "Partial"}
                          </span>
                        </div>
                        <p>{item.day} · {item.workout_date}</p>
                        <small>
                          {item.completed_count} of {item.total_exercises} exercises completed
                          {item.completed_exercises?.length
                            ? ` · ${item.completed_exercises.join(", ")}`
                            : ""}
                        </small>
                      </div>
                      <div className="fd-progress-history-duration">
                        <strong>{item.total_minutes}</strong>
                        <span>MIN</span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* PROFILE */}
          {activeSection === "Profile" && (
            <section className="fd-section-placeholder">
              <span className="fd-eyebrow">ABOUT YOU</span>
              <h1>Your profile</h1>
              <p>Your fitness preferences from onboarding.</p>

              <div className="fd-panel fd-detail-panel">
                <div className="fd-profile-heading">
                  <div className="fd-avatar large">{userInitial}</div>
                  <div>
                    <h3>{profile.name || firstName}</h3>
                    <span>{profile.email || "FitMate member"}</span>
                  </div>
                </div>

                <div className="fd-detail-row">
                  <span>Fitness goal</span>
                  <strong>{profile.goal}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Experience</span>
                  <strong>{profile.experience}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Weekly availability</span>
                  <strong>{profile.days}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Session duration</span>
                  <strong>{profile.duration}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Workout location</span>
                  <strong>{profile.workoutLocation || "Not specified"}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Equipment</span>
                  <strong>{profile.equipment || "Not specified"}</strong>
                </div>
                <div className="fd-detail-row">
                  <span>Exercise limitations</span>
                  <strong>{profile.limitations || "None specified"}</strong>
                </div>
              </div>
            </section>
          )}

          <footer className="fd-footer">
            <span>FITMATE.AI</span>
            <span>Consistency over perfection.</span>
          </footer>
        </section>

        {/* RIGHT AI CHAT PANEL */}
        <aside className="fd-coach-column">
          <AICoach profile={profile} />
        </aside>
      </div>

      {/* DESKTOP LAYOUT: mobile navigation remains hidden by CSS */}
      <nav className="fd-mobile-nav">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.label}
              className={activeSection === item.label ? "active" : ""}
              onClick={() => setActiveSection(item.label)}
            >
              <Icon size={19} />
              <span>
                {item.label === "Dashboard" ? "Home" : item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
