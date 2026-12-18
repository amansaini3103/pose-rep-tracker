import { HERO_CATCHPHRASES } from "../utils/constants";
import pushup from "../assets/pushup view.png";
import calibration from "../assets/calibration view.png";
import "../css/hero.css";

const randomCatchphrase =
  HERO_CATCHPHRASES[Math.floor(Math.random() * HERO_CATCHPHRASES.length)];

const Hero = () => {
  return (
    <main className="hero-container">
      <section className="hero-intro">
        <p className="hero-eyebrow">
          <span aria-hidden="true"></span> Your AI-powered workout companion
        </p>
        <h1 className="greeting">
          Get stronger,
          <br />
          <span>one rep at a time.</span>
        </h1>
        <p className="random-tagline">
          {randomCatchphrase} Start with real-time rep counting and helpful form
          cues.
        </p>
      </section>
      <div className="selection-grid">
        <a href="/exercise" className="feature-card feature-card-primary">
          <div className="feature-card-copy">
            <span className="feature-kicker">START HERE</span>
            <h2>Track a workout</h2>
            <p>Choose an exercise and let your camera count each rep.</p>
          </div>
          <div className="feature-card-visual">
            <img
              src={pushup}
              alt="Person holding a push-up position"
              className="grid-img"
            />
          </div>
          <span className="feature-card-action">
            Start moving <span aria-hidden="true">↗</span>
          </span>
        </a>
        <article className="feature-card feature-card-secondary">
          <div className="feature-card-copy">
            <span className="feature-kicker">COMING SOON</span>
            <h2>Personal calibration</h2>
            <p>Make your movement targets feel more like you.</p>
          </div>
          <div className="feature-card-visual calibration-visual">
            <img src={calibration} alt="" className="grid-img" />
          </div>
          <span className="feature-card-action feature-card-action-muted">
            In development
          </span>
        </article>
      </div>
    </main>
  );
};

export default Hero;