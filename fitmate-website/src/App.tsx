
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Brain,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Heart,
  Menu,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { useState } from "react";
import "./App.css";
import Onboarding from "./Onboarding";
import Dashboard, { type FitnessProfile } from "./Dashboard";

const features = [
  {
    icon: Brain,
    title: "Your personal AI coach",
    description:
      "Get supportive guidance, practical fitness advice and personalized recommendations whenever you need them.",
  },
  {
    icon: Activity,
    title: "Adaptive workouts",
    description:
      "Your workout adjusts to your energy, available time and how your body feels each day.",
  },
  {
    icon: CalendarDays,
    title: "A plan that fits your life",
    description:
      "Follow a personalized weekly plan that respects your schedule and fitness goals.",
  },
  {
    icon: Heart,
    title: "Daily wellness check-ins",
    description:
      "Tell FitMate how you feel. Your coach uses your check-ins to help make better daily decisions.",
  },
  {
    icon: Zap,
    title: "Get back on track",
    description:
      "Missed a workout? No guilt. Get a practical way to restart and keep moving forward.",
  },
  {
    icon: Target,
    title: "Progress that matters",
    description:
      "Build sustainable habits and celebrate the small wins that keep you moving.",
  },
];

const steps = [
  {
    number: "01",
    title: "Tell us about yourself",
    description: "Share your goals, experience, schedule and available equipment.",
    icon: Target,
  },
  {
    number: "02",
    title: "Check in every day",
    description: "Let your AI coach know your energy, mood and available time.",
    icon: Heart,
  },
  {
    number: "03",
    title: "Get an adaptive plan",
    description: "Receive workout recommendations that respond to your day.",
    icon: Sparkles,
  },
  {
    number: "04",
    title: "Build consistency",
    description: "Track your progress and keep moving at your own pace.",
    icon: Activity,
  },
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [fitnessProfile, setFitnessProfile] =
    useState<FitnessProfile | null>(null);

  const closeMenu = () => setMenuOpen(false);

  const openOnboarding = () => {
    closeMenu();
    setShowDashboard(false);
    setShowOnboarding(true);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const backToWebsite = () => {
    setShowOnboarding(false);
    setShowDashboard(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const openDashboard = (profile: FitnessProfile) => {
    setFitnessProfile(profile);
    setShowOnboarding(false);
    setShowDashboard(true);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (showDashboard && fitnessProfile) {
    return (
      <Dashboard
        profile={fitnessProfile}
        onBackToWebsite={backToWebsite}
      />
    );
  }

  if (showOnboarding) {
    return (
      <Onboarding
        onBack={backToWebsite}
        onComplete={openDashboard}
      />
    );
  }

  return (
    <div className="website">
      <header className="navbar">
        <a href="#home" className="brand" onClick={closeMenu}>
          <span className="brand-mark">
            <Activity size={25} />
          </span>
          <span>
            <strong>
              FitMate<span>.ai</span>
            </strong>
            <small>Train · Track · Thrive</small>
          </span>
        </a>

        <button
          className="mobile-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          <Menu size={24} />
        </button>

        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#coach" onClick={closeMenu}>Meet your coach</a>
          <a href="#preview" onClick={closeMenu}>Explore</a>

          <button
            type="button"
            className="nav-cta"
            onClick={openOnboarding}
          >
            Get Started <ArrowUpRight size={16} />
          </button>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-glow" />

          <div className="hero-content">
            <div className="eyebrow">
              <span className="online-dot" />
              YOUR PERSONAL AI FITNESS COACH
            </div>

            <h1>
              Fitness that adapts
              <br />
              to <span>your life.</span>
            </h1>

            <p className="hero-subtitle">
              Meet your AI fitness coach that understands your energy,
              your schedule and your everyday challenges.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="primary-button"
                onClick={openOnboarding}
              >
                Start your journey <ArrowRight size={19} />
              </button>

              <a href="#how-it-works" className="secondary-button">
                Discover FitMate
              </a>
            </div>

            <div className="hero-trust">
              <div className="trust-icon">
                <CheckCircle2 size={18} />
              </div>
              <span>Personalized fitness</span>
              <span className="trust-separator">·</span>
              <span>Flexible routines</span>
              <span className="trust-separator">·</span>
              <span>Consistent progress</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="robot-orbit orbit-one" />
            <div className="robot-orbit orbit-two" />
            <div className="robot-glow" />

            <img
              src="/images/fitmate-robot.png"
              alt="FitMate AI humanoid fitness coach"
              className="hero-robot"
            />

            <div className="floating-card coach-status">
              <span className="status-indicator" />
              <div>
                <strong>Agent Active</strong>
                <small>Your coach is ready</small>
              </div>
            </div>

            <div className="floating-card adaptive-card">
              <div className="floating-icon">
                <Sparkles size={19} />
              </div>
              <div>
                <strong>Workout adapted</strong>
                <small>Built around your day</small>
              </div>
            </div>

            <div className="hero-caption">
              <Sparkles size={15} />
              Your journey. Your pace.
            </div>
          </div>

          <div className="hero-bottom-glow" />
        </section>

        <section className="intro-strip">
          <div>
            <span className="intro-label">THE FITMATE DIFFERENCE</span>
            <h2>
              Life doesn't follow a fitness plan.
              <br />
              <span>Your fitness plan should understand that.</span>
            </h2>
          </div>
          <p>
            Busy days, low energy and unexpected breaks are part of life.
            FitMate helps you adjust instead of giving up.
          </p>
        </section>

        <section className="features-section section" id="features">
          <div className="section-heading">
            <span className="eyebrow">BUILT AROUND YOU</span>
            <h2>
              More than a workout plan.
              <br />
              <span>A coach that adapts.</span>
            </h2>
            <p>
              Everything you need to make fitness more personal,
              flexible and sustainable.
            </p>
          </div>

          <div className="feature-grid">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article className="feature-card" key={feature.title}>
                  <div className="feature-icon">
                    <Icon size={23} />
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <span className="feature-arrow">
                    <ArrowUpRight size={18} />
                  </span>
                </article>
              );
            })}
          </div>
        </section>

        <section className="coach-section section" id="coach">
          <div className="coach-visual">
            <div className="coach-image-glow" />
            <img
              src="/images/fitmate-robot.png"
              alt="Your FitMate AI personal fitness coach"
            />
            <div className="coach-floating-note">
              <MessageCircle size={18} />
              <span>Here for your everyday wins.</span>
            </div>
          </div>

          <div className="coach-copy">
            <span className="eyebrow">MEET YOUR FITNESS PARTNER</span>
            <h2>
              A little support
              <br />
              can change <span>everything.</span>
            </h2>
            <p>
              Your FitMate AI coach is designed to make fitness feel
              approachable. Get encouragement, understand your options
              and make progress without chasing perfection.
            </p>

            <ul className="coach-benefits">
              <li><CheckCircle2 size={19} /> Guidance based on your goals</li>
              <li><CheckCircle2 size={19} /> Workouts that adjust to your day</li>
              <li><CheckCircle2 size={19} /> Encouragement without judgment</li>
            </ul>

            <button
              type="button"
              className="text-link"
              onClick={openOnboarding}
            >
              Meet your coach <ArrowRight size={18} />
            </button>
          </div>
        </section>

        <section className="how-section section" id="how-it-works">
          <div className="section-heading">
            <span className="eyebrow">SIMPLE BY DESIGN</span>
            <h2>
              Your journey starts
              <br />
              <span>one step at a time.</span>
            </h2>
            <p>
              A simple approach to building a fitness habit that lasts.
            </p>
          </div>

          <div className="steps-grid">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <article className="step-card" key={step.number}>
                  <div className="step-top">
                    <span>{step.number}</span>
                    <Icon size={25} />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="adaptive-section section" id="preview">
          <div className="adaptive-copy">
            <span className="eyebrow">FLEXIBILITY IS THE FEATURE</span>
            <h2>
              Your day changes.
              <br />
              <span>Your plan can too.</span>
            </h2>
            <p>
              Have only 15 minutes? Feeling low on energy? Need a recovery
              day? FitMate considers your daily check-in before recommending
              your next step.
            </p>

            <div className="adaptation-list">
              <div>
                <Clock3 size={20} />
                <span>
                  <strong>Limited time</strong>
                  <small>Adjust the workout to your available minutes.</small>
                </span>
              </div>
              <div>
                <Heart size={20} />
                <span>
                  <strong>Low energy</strong>
                  <small>Make room for a gentler day when needed.</small>
                </span>
              </div>
              <div>
                <ShieldCheck size={20} />
                <span>
                  <strong>Recovery matters</strong>
                  <small>Rest is part of a sustainable routine.</small>
                </span>
              </div>
            </div>
          </div>

          <div className="adaptive-preview">
            <div className="preview-topbar">
              <span className="preview-dot" />
              <strong>FITMATE AI</strong>
              <span className="preview-live">PERSONALIZED</span>
            </div>

            <div className="preview-greeting">
              <span>YOUR DAILY CHECK-IN</span>
              <h3>How are you feeling today?</h3>
              <p>Let's make today's plan work for you.</p>
            </div>

            <div className="preview-metrics">
              <div>
                <span>Energy</span>
                <strong>4 / 5</strong>
                <div className="metric-track">
                  <i style={{ width: "80%" }} />
                </div>
              </div>
              <div>
                <span>Available time</span>
                <strong>30 min</strong>
                <div className="metric-track">
                  <i style={{ width: "60%" }} />
                </div>
              </div>
            </div>

            <div className="preview-recommendation">
              <div className="preview-recommendation-icon">
                <Sparkles size={20} />
              </div>
              <div>
                <span>YOUR COACH RECOMMENDS</span>
                <strong>A workout that fits your day</strong>
                <small>Personalized around your check-in</small>
              </div>
              <ArrowUpRight size={18} />
            </div>

            <div className="preview-footer">
              <CheckCircle2 size={17} />
              Your plan. Your pace. Your progress.
            </div>
          </div>
        </section>

        <section className="cta-section" id="get-started">
          <div className="cta-glow" />
          <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
          <h2>
            Ready to make fitness
            <br />
            <span>fit your life?</span>
          </h2>
          <p>
            Start with your goals. Take it one day at a time.
            Let FitMate help you build consistency.
          </p>
          <button
            type="button"
            className="primary-button"
            onClick={openOnboarding}
          >
            Start your fitness journey <ArrowRight size={19} />
          </button>
          <small>
            Consistency over perfection. Every day counts.
          </small>
        </section>
      </main>

      <footer className="footer">
        <a href="#home" className="brand">
          <span className="brand-mark">
            <Activity size={23} />
          </span>
          <span>
            <strong>
              FitMate<span>.ai</span>
            </strong>
            <small>Train · Track · Thrive</small>
          </span>
        </a>
        <p>Made for real life. Built for consistency.</p>
        <span className="footer-copy">© 2026 FitMate AI</span>
      </footer>
    </div>
  );
}

export default App;
