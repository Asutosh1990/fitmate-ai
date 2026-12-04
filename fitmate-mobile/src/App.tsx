
import { useState } from "react";

import {
  Activity,
  ArrowRight,
  Bell,
  Brain,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Dumbbell,
  Flame,
  Heart,
  Home,
  MessageCircle,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Zap,
} from "lucide-react";

import "./App.css";
import CoachChat from "./CoachChat";
import MyPlan from "./MyPlan";

function HumanoidRobot() {
  return (
    <div className="agent-visual realistic-robot-stage">
      <div className="robot-image-glow" />

      <img
        src="/images/fitmate-robot.png"
        alt="FitMate AI humanoid fitness coach"
        className="realistic-robot-image"
      />

      <div className="robot-floating-label label-left">
        <Heart size={14} />
        <span>YOUR COACH</span>
      </div>

      <div className="robot-floating-label label-right">
        <Zap size={14} />
        <span>AI POWERED</span>
      </div>
    </div>
  );
}

function AppHeader() {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-icon">
          <Activity size={21} />
        </div>
        <span>
          fitmate<span className="brand-purple">.ai</span>
        </span>
      </div>

      <div className="header-actions">
        <span className="online-status">
          <i /> AI ONLINE
        </span>

        <button className="notification-button" aria-label="Notifications">
          <Bell size={19} />
        </button>

        <div className="avatar">A</div>
      </div>
    </header>
  );
}

type BottomNavigationProps = {
  activeTab: string;
  setActiveTab: (tab: string) => void;
};

function BottomNavigation({
  activeTab,
  setActiveTab,
}: BottomNavigationProps) {
  return (
    <nav className="bottom-nav">
      <button
        className={`nav-item ${activeTab === "Home" ? "selected" : ""}`}
        onClick={() => setActiveTab("Home")}
      >
        <Home size={20} />
        <span>Home</span>
      </button>

      <button
        className={`nav-item ${activeTab === "AI Coach" ? "selected" : ""}`}
        onClick={() => setActiveTab("AI Coach")}
      >
        <MessageCircle size={20} />
        <span>AI Coach</span>
      </button>

      <button
        className={`nav-item ${activeTab === "My Plan" ? "selected" : ""}`}
        onClick={() => setActiveTab("My Plan")}
      >
        <CalendarDays size={20} />
        <span>My Plan</span>
      </button>

      <button
        className={`nav-item ${activeTab === "Progress" ? "selected" : ""}`}
        onClick={() => setActiveTab("Progress")}
      >
        <TrendingUp size={20} />
        <span>Progress</span>
      </button>

      <button
        className={`nav-item ${activeTab === "Profile" ? "selected" : ""}`}
        onClick={() => setActiveTab("Profile")}
      >
        <UserRound size={20} />
        <span>Profile</span>
      </button>
    </nav>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("Home");

  if (activeTab === "AI Coach") {
    return (
      <div className="app-shell">
        <CoachChat onBack={() => setActiveTab("Home")} />

        <BottomNavigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      </div>
    );
  }

  if (activeTab === "My Plan") {
    return (
      <div className="app-shell my-plan-app-shell">
        <AppHeader />

        <main className="main-content my-plan-main-content">
          <MyPlan onBack={() => setActiveTab("Home")} />
        </main>

        <BottomNavigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      </div>
    );
  }

  if (activeTab === "Progress" || activeTab === "Profile") {
    const isProgress = activeTab === "Progress";

    return (
      <div className="app-shell">
        <AppHeader />

        <main className="main-content">
          <div className="eyebrow">
            {isProgress ? "YOUR FITNESS JOURNEY" : "YOUR PERSONAL SPACE"}
          </div>

          <h1>
            {isProgress ? (
              <>Your <span className="purple-text">progress.</span></>
            ) : (
              <>Your <span className="purple-text">profile.</span></>
            )}
          </h1>

          <p>
            {isProgress
              ? "Your workout history and consistency insights will appear here."
              : "Your fitness goals and personal preferences will appear here."}
          </p>
        </main>

        <BottomNavigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppHeader />

      <main className="main-content">
        <section className="welcome-section">
          <div>
            <div className="eyebrow">YOUR FITNESS SPACE</div>

            <h1>
              Hey Alex<span className="purple-text">.</span>
            </h1>

            <p>
              Your fitness journey is looking good. Let's keep the momentum.
            </p>
          </div>

          <div className="streak">
            <Flame size={18} />
            <div>
              <strong>3 days</strong>
              <small>Consistency streak</small>
            </div>
          </div>
        </section>

        <section className="agent-card">
          <div className="agent-background-glow" />

          <div className="agent-header">
            <div className="agent-active">
              <span className="active-dot" />
              AGENT ACTIVE
            </div>

            <span className="agent-version">
              FITMATE INTELLIGENCE · 01
            </span>
          </div>

          <HumanoidRobot />

          <div className="agent-copy">
            <div className="agent-kicker">
              YOUR PERSONAL AI FITNESS COACH
            </div>

            <h2>
              Your fitness.
              <br />
              <span>Your intelligence.</span>
            </h2>

            <p>
              I'm tracking your goals, adapting your workouts and helping
              you build a routine that actually works for your life.
            </p>
          </div>

          <div className="agent-capabilities">
            <span><Brain size={14} /> Personalized</span>
            <span><Zap size={14} /> Adaptive</span>
            <span><Heart size={14} /> Supportive</span>
          </div>

          <button
            className="coach-button"
            onClick={() => setActiveTab("AI Coach")}
          >
            Meet your AI coach <ArrowRight size={17} />
          </button>

          <div className="agent-footnote">
            <span className="tiny-pulse" />
            YOUR AI COMPANION IS READY
          </div>
        </section>

        <section className="insight-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">A LITTLE INTELLIGENCE FOR TODAY</div>
              <h2>Your daily focus</h2>
            </div>

            <Sparkles className="heading-spark" size={20} />
          </div>

          <div className="insight-card">
            <div className="insight-icon">
              <Target size={19} />
            </div>

            <div className="insight-content">
              <span>AI INSIGHT</span>
              <h3>You're one workout away from your weekly goal.</h3>
              <p>
                Keep it manageable. A consistent 30-minute session is
                enough to stay on track.
              </p>
            </div>

            <ChevronRight className="insight-arrow" size={18} />
          </div>
        </section>

        <section className="workout-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">BUILT AROUND YOUR ROUTINE</div>
              <h2>Today's workout</h2>
            </div>

            <button
              className="view-link"
              onClick={() => setActiveTab("My Plan")}
            >
              View plan <ArrowRight size={14} />
            </button>
          </div>

          <div className="workout-card">
            <div className="workout-art">
              <div className="workout-art-glow" />
              <Dumbbell size={32} strokeWidth={1.4} />
              <span>AI PICK</span>
            </div>

            <div className="workout-info">
              <span className="workout-type">STRENGTH · BEGINNER</span>
              <h3>Full Body Strength</h3>

              <div className="workout-meta">
                <span><Clock3 size={13} /> 30 min</span>
                <span><Activity size={13} /> Moderate</span>
              </div>

              <button onClick={() => setActiveTab("My Plan")}>
                Explore workout <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </section>

        <section className="week-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">SMALL STEPS ADD UP</div>
              <h2>Your weekly momentum</h2>
            </div>

            <TrendingUp size={19} className="heading-spark" />
          </div>

          <div className="week-card">
            <div className="week-summary">
              <div>
                <span>WORKOUTS COMPLETED</span>
                <strong>3<span>/4</span></strong>
                <small>75% of your weekly goal</small>
              </div>

              <div className="week-progress">
                <div className="week-progress-inner">
                  <strong>75%</strong>
                </div>
              </div>
            </div>

            <div className="week-days">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
                <div className="week-day" key={i}>
                  <div className={i < 3 ? "day-circle completed" : "day-circle"}>
                    {i < 3 && <Check size={12} />}
                  </div>
                  <span>{day}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <BottomNavigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
    </div>
  );
}

export default App;
