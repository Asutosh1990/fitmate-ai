
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  LoaderCircle,
} from "lucide-react";
import "./Onboarding.css";
import type { FitnessProfile } from "./Dashboard";

type OnboardingProps = {
  onBack: () => void;
  onComplete: (profile: FitnessProfile) => void;
};

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

const goals = [
  { icon: "⚡", title: "Lose weight", description: "Build a healthier routine" },
  { icon: "💪", title: "Build muscle", description: "Get stronger over time" },
  { icon: "❤️", title: "Improve fitness", description: "Build stamina and energy" },
  { icon: "🌱", title: "Stay active", description: "Make movement a habit" },
];

const experienceLevels = [
  { title: "Beginner", description: "I'm just getting started" },
  { title: "Intermediate", description: "I exercise occasionally" },
  { title: "Advanced", description: "I have a regular routine" },
];

const daysOptions = ["2 days", "3 days", "4 days", "5 days"];
const durationOptions = ["15 minutes", "30 minutes", "45 minutes", "60 minutes"];

export default function Onboarding({ onBack, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);

  const [goal, setGoal] = useState("");
  const [experience, setExperience] = useState("");
  const [days, setDays] = useState("3 days");
  const [duration, setDuration] = useState("30 minutes");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [workoutLocation, setWorkoutLocation] = useState("Gym");
  const [equipment, setEquipment] = useState("");
  const [limitations, setLimitations] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const totalSteps = 4;

  const canContinue =
    (step === 0 && goal !== "") ||
    (step === 1 && experience !== "") ||
    step === 2 ||
    (step === 3 &&
      name.trim().length > 0 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  function nextStep() {
    setError("");
    if (step < totalSteps) {
      setStep((current) => current + 1);
    }
  }

  function previousStep() {
    setError("");
    if (step > 0) {
      setStep((current) => current - 1);
    } else {
      onBack();
    }
  }

  async function finishOnboarding() {
    if (submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const normalizedEmail = email.trim().toLowerCase();
      let userId = 0;

      // Reuse the user created by an earlier attempt if profile saving failed.
      const storedId = Number(localStorage.getItem("fitmate-user-id"));
      const storedEmail = localStorage.getItem("fitmate-user-email");

      if (
        storedId > 0 &&
        storedEmail?.toLowerCase() === normalizedEmail
      ) {
        userId = storedId;
      } else {
        const registerResponse = await fetch(`${API_BASE_URL}/api/v1/users`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: normalizedEmail,
          }),
        });

        const registerData = await registerResponse.json().catch(() => ({}));

        if (!registerResponse.ok) {
          if (registerResponse.status === 409) {
            throw new Error(
              "This email is already registered. Please use the same browser and account you registered with, or try another email."
            );
          }

          throw new Error(
            registerData.error || "We couldn't create your FitMate account."
          );
        }

        userId = Number(registerData.user?.id);

        if (!userId) {
          throw new Error("The server did not return a valid user ID.");
        }

        localStorage.setItem("fitmate-user-id", String(userId));
        localStorage.setItem("fitmate-user-email", normalizedEmail);
      }

      const profilePayload = {
        user_id: userId,
        fitness_goal: goal,
        experience_level: experience,
        workout_location: workoutLocation,
        available_days: Number.parseInt(days, 10),
        workout_duration: Number.parseInt(duration, 10),
        equipment: equipment.trim(),
        exercise_limitations: limitations.trim(),
      };

      const profileResponse = await fetch(
        `${API_BASE_URL}/api/v1/onboarding`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profilePayload),
        }
      );

      const profileData = await profileResponse.json().catch(() => ({}));

      if (!profileResponse.ok) {
        throw new Error(
          profileData.error || "We couldn't save your fitness profile."
        );
      }

      onComplete({
        name: name.trim(),
        email: normalizedEmail,
        goal,
        experience,
        days,
        duration,
        workoutLocation,
        equipment: equipment.trim(),
        limitations: limitations.trim(),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const progressStep = Math.min(step + 1, totalSteps);

  return (
    <main className="onboarding-page">
      <header className="onboarding-header">
        <button className="onboarding-brand" onClick={onBack} type="button">
          fitmate<span>.ai</span>
        </button>

        <div className="onboarding-secure">
          <Sparkles size={15} />
          YOUR PERSONAL AI COACH
        </div>
      </header>

      <section className="onboarding-layout">
        <div className="onboarding-content">
          <div className="onboarding-progress">
            <div className="progress-label">
              <span>GETTING TO KNOW YOU</span>
              <span>{progressStep} OF {totalSteps}</span>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${(progressStep / totalSteps) * 100}%` }}
              />
            </div>
          </div>

          {step < totalSteps && (
            <>
              <div className="coach-intro">
                <span className="eyebrow">LET'S MAKE THIS PERSONAL</span>
                <h1>
                  {step === 0 && "Let's get to know you."}
                  {step === 1 && "Every journey starts somewhere."}
                  {step === 2 && "Let's make it realistic."}
                  {step === 3 && "A little more about you."}
                </h1>
                <p>
                  {step === 0 &&
                    "What's the biggest thing you'd like to achieve with your fitness?"}
                  {step === 1 &&
                    "How would you describe your current fitness experience?"}
                  {step === 2 &&
                    "We'll build a routine around the time you actually have."}
                  {step === 3 &&
                    "These details help us create workouts that fit your environment."}
                </p>
              </div>

              {step === 0 && (
                <div className="choice-grid">
                  {goals.map((item) => (
                    <button
                      type="button"
                      key={item.title}
                      className={`choice-card ${goal === item.title ? "selected" : ""}`}
                      onClick={() => setGoal(item.title)}
                    >
                      <span className="choice-icon">{item.icon}</span>
                      <span className="choice-title">{item.title}</span>
                      <span className="choice-description">{item.description}</span>
                      {goal === item.title && (
                        <span className="choice-check">
                          <Check size={15} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {step === 1 && (
                <div className="vertical-choices">
                  {experienceLevels.map((item) => (
                    <button
                      type="button"
                      key={item.title}
                      className={`experience-card ${experience === item.title ? "selected" : ""}`}
                      onClick={() => setExperience(item.title)}
                    >
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.description}</small>
                      </span>
                      <span className="radio-indicator">
                        {experience === item.title && <span />}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {step === 2 && (
                <div className="schedule-choices">
                  <div className="schedule-field">
                    <label>How many days can you work out each week?</label>
                    <div className="option-grid">
                      {daysOptions.map((item) => (
                        <button
                          type="button"
                          key={item}
                          className={days === item ? "option selected" : "option"}
                          onClick={() => setDays(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="schedule-field">
                    <label>How much time can you usually spare?</label>
                    <div className="option-grid">
                      {durationOptions.map((item) => (
                        <button
                          type="button"
                          key={item}
                          className={duration === item ? "option selected" : "option"}
                          onClick={() => setDuration(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="onboarding-form-fields">
                  <div className="onboarding-input-group">
                    <label htmlFor="fitmate-name">Your name</label>
                    <input
                      id="fitmate-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      autoComplete="name"
                    />
                  </div>

                  <div className="onboarding-input-group">
                    <label htmlFor="fitmate-email">Email address</label>
                    <input
                      id="fitmate-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>

                  <div className="onboarding-input-group">
                    <label>Where do you usually work out?</label>
                    <div className="option-grid">
                      {["Home", "Gym"].map((item) => (
                        <button
                          type="button"
                          key={item}
                          className={
                            workoutLocation === item ? "option selected" : "option"
                          }
                          onClick={() => setWorkoutLocation(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="onboarding-input-group">
                    <label htmlFor="fitmate-equipment">
                      Available equipment <span>(optional)</span>
                    </label>
                    <input
                      id="fitmate-equipment"
                      value={equipment}
                      onChange={(e) => setEquipment(e.target.value)}
                      placeholder="e.g. Dumbbells, Treadmill"
                    />
                  </div>

                  <div className="onboarding-input-group">
                    <label htmlFor="fitmate-limitations">
                      Injuries or exercise limitations <span>(optional)</span>
                    </label>
                    <textarea
                      id="fitmate-limitations"
                      value={limitations}
                      onChange={(e) => setLimitations(e.target.value)}
                      placeholder="Tell us about any movements you need to avoid"
                      rows={3}
                    />
                  </div>
                </div>
              )}

              {error && <p className="onboarding-error">{error}</p>}

              <div className="onboarding-actions">
                <button
                  type="button"
                  className="back-button"
                  onClick={previousStep}
                  disabled={submitting}
                >
                  <ArrowLeft size={17} />
                  Back
                </button>

                <button
                  type="button"
                  className="continue-button"
                  onClick={nextStep}
                  disabled={!canContinue || submitting}
                >
                  Continue
                  <ArrowRight size={17} />
                </button>
              </div>

              <p className="onboarding-note">
                Your answers help us create a routine that works with your life.
              </p>
            </>
          )}

          {step === totalSteps && (
            <div className="onboarding-complete">
              <div className="complete-icon">
                <Check size={30} />
              </div>

              <span className="eyebrow">YOUR STARTING POINT</span>
              <h1>You're ready to begin.</h1>
              <p>
                Here's what we'll use to shape your first FitMate experience.
              </p>

              <div className="summary-card">
                <div><span>Name</span><strong>{name}</strong></div>
                <div><span>Your goal</span><strong>{goal}</strong></div>
                <div><span>Experience</span><strong>{experience}</strong></div>
                <div><span>Weekly availability</span><strong>{days}</strong></div>
                <div><span>Workout duration</span><strong>{duration}</strong></div>
                <div><span>Workout location</span><strong>{workoutLocation}</strong></div>
                <div><span>Equipment</span><strong>{equipment || "Not specified"}</strong></div>
              </div>

              {error && <p className="onboarding-error">{error}</p>}

              <button
                type="button"
                className="continue-button summary-button"
                onClick={finishOnboarding}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <LoaderCircle size={17} className="onboarding-spinner" />
                    Setting up your account...
                  </>
                ) : (
                  <>
                    Open my dashboard
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

              <p className="onboarding-note">
                Your FitMate dashboard is ready. Let's start building consistency.
              </p>
            </div>
          )}
        </div>

        <aside className="onboarding-coach">
          <div className="coach-glow" />
          <img
            src="/images/fitmate-robot.png"
            alt="FitMate AI humanoid fitness coach"
            className="onboarding-robot"
          />

          <div className="coach-message">
            <span className="coach-status">
              <span /> COACH ONLINE
            </span>
            <h2>
              {step === 0 && "Your goals. Your pace. Your journey."}
              {step === 1 && "No pressure. Every starting point is valid."}
              {step === 2 && "A realistic plan beats a perfect plan."}
              {step >= 3 && "Let's make consistency happen."}
            </h2>
            <p>
              I'll adapt your fitness journey as your schedule, energy and life change.
            </p>
          </div>

          <span className="coach-decoration">FITNESS, REIMAGINED.</span>
        </aside>
      </section>
    </main>
  );
}
